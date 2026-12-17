/**
 * Qué números pueden aparecer escritos en el repo: solo los que no pueden ser de nadie.
 *
 * Un teléfono fijo o celular de Argentina solo puede escribirse si cae en un bloque que ENACOM
 * no asignó: ninguna compañía puede darle esa línea a una persona. Las pruebas leen esos bloques
 * con `tablaDePrueba()` (enacom-para-pruebas.ts). Un número completo en un bloque asignado se
 * rechaza siempre, aunque termine en 0000 o 1234: esos finales son justo los que eligen las
 * empresas.
 *
 * Los 0800, 0810, 0600 y 0610 no figuran en la tabla de ENACOM, así que para ellos no hay forma
 * de saber si están libres: solo se aceptan con una cola de relleno, y antes de agregar uno hay
 * que buscarlo en la web. Lo mismo con los del exterior, salvo los rangos reservados para
 * ficción (555-01xx en EE.UU., 07946 0xxxxx en el Reino Unido).
 */

import { normalizePhone } from './normalize.ts'
import type { IndbloqEntry, IndEntry } from './types.ts'

// El relleno con el que el comparador arma un número por bloque (scripts/comparar-con-main.ts).
const RELLENO_DEL_COMPARADOR = '3579246813'

// Colas permitidas aunque no sean de relleno. "0221" es una característica (La Plata) que
// las pruebas de sufijo necesitan escribir sola después de una barra.
const COLAS_PERMITIDAS = new Set(['0221'])

// Dígitos que no son un teléfono: el bloque de ENACOM de una prueba y constantes.
const DIGITOS_PERMITIDOS = new Set([
  RELLENO_DEL_COMPARADOR,
  RELLENO_DEL_COMPARADOR.slice(0, 7),
  '4294967296', // 2^32, el módulo del generador de azar
  '2925491', // un bloque de ENACOM, no un abonado
  '5492362', // el prefijo "+54 9 2362" de un comentario
  '00542362', // el prefijo "0054 2362" de un comentario
  '1501115', // "15 (011 15)": el formato antiguo, en el nombre de una prueba
  '0224115', // una característica con un 15 suelto, en una prueba
  '35493549', // el relleno que repite la característica
  '41898282', // el número de usuario de github-actions[bot], en su mail
])

/** Todas las colas de relleno de ese largo (2, 3 o 4 dígitos). */
export function colasDeRelleno(largo: number): string[] {
  const colas = new Set<string>()
  const digito = (i: number) => String(i)
  for (let d = 0; d < 10; d++) colas.add(digito(d).repeat(largo))
  for (let s = 0; s + largo <= 10; s++) {
    colas.add(Array.from({ length: largo }, (_, i) => digito(s + i)).join(''))
  }
  for (let s = largo - 1; s <= 9; s++) {
    colas.add(Array.from({ length: largo }, (_, i) => digito(s - i)).join(''))
  }
  if (largo >= 3) {
    for (let a = 0; a < 10; a++) {
      for (let b = 0; b < 10; b++) {
        if (a !== b)
          colas.add(Array.from({ length: largo }, (_, i) => digito(i % 2 ? b : a)).join(''))
      }
    }
  }
  colas.add(RELLENO_DEL_COMPARADOR.slice(0, largo))
  return [...colas]
}

export function esColaDeRelleno(cola: string): boolean {
  return COLAS_PERMITIDAS.has(cola) || colasDeRelleno(cola.length).includes(cola)
}

// Cuatro dígitos seguidos en escalera: 1234, 5678, 4321. Un número con una escalera adentro
// es de ejemplo, no de una línea.
const ESCALERA = /(?:0123|1234|2345|3456|4567|5678|6789|9876|8765|7654|6543|5432|4321|3210)/

// Rangos que los países reservan para ejemplos y ficción.
const RESERVADOS = /(?:5550[1-9]\d\d|79460\d\d\d)/

const CANDIDATO = /(?<![A-Za-z0-9_.])\+?\d[\d ()\-.]*\d(?![A-Za-z0-9])/g

export interface NumeroDeRelleno {
  numero: string
  linea: number
  motivo: string
}

/**
 * Los números del texto que podrían ser de alguien, con el motivo. Se leen con `paraLeer` (la
 * tabla de las pruebas, para que los números de prueba se lean como en las pruebas) y se
 * comparan contra `asignados` (la copia real de ENACOM).
 */
export function numerosQueNoSonDeRelleno(
  texto: string,
  indLookup: Record<string, IndEntry>,
  paraLeer: Record<string, IndbloqEntry>,
  asignados: Record<string, IndbloqEntry>,
): NumeroDeRelleno[] {
  const salida: NumeroDeRelleno[] = []
  for (const m of texto.matchAll(CANDIDATO)) {
    const numero = m[0]
    const digitos = numero.replace(/\D/g, '')
    if (digitos.length < 7 || /^(\d)\1+$/.test(digitos) || DIGITOS_PERMITIDOS.has(digitos)) continue
    if (paraLeer[digitos] || asignados[digitos]) continue // un bloque: una asignación, no una línea
    if (/^(\d{1,2}-\d{1,2}-\d{4}|\d{4}-\d{2}-\d{2})$/.test(numero)) continue // una fecha
    const linea = texto.slice(0, m.index).split('\n').length
    const motivo = motivoDeNumero(numero, digitos, indLookup, paraLeer, asignados)
    if (motivo) salida.push({ numero, linea, motivo })
  }
  return salida
}

function motivoDeNumero(
  numero: string,
  digitos: string,
  indLookup: Record<string, IndEntry>,
  paraLeer: Record<string, IndbloqEntry>,
  indbloq: Record<string, IndbloqEntry>,
): string | null {
  const e164 = normalizePhone(numero, indLookup, paraLeer).e164
  const partes = e164 ? e164.split(' | ') : []
  if (partes.length > 0) {
    for (const parte of partes) {
      const motivo = motivoDeE164(parte, indbloq)
      if (motivo) return motivo
    }
    return null
  }
  // No se lee como número (a propósito, en las pruebas de error). Si tiene el largo de un número
  // nacional, igual no puede caer en un bloque asignado.
  const nacional = digitos.replace(/^0/, '')
  if (nacional.length === 10 && /^[1-7]/.test(nacional)) {
    const largo = [8, 7, 6].find((l) => indbloq[nacional.slice(0, l)])
    return largo === undefined
      ? null
      : `cae en el bloque ${nacional.slice(0, largo)}, que ENACOM asignó`
  }
  // Sin característica (7 u 8 dígitos) no es un teléfono completo: no alcanza para llamar a nadie.
  if (nacional.length <= 8) return null
  const dePrueba =
    ESCALERA.test(digitos) ||
    esColaDeRelleno(digitos.slice(-4)) ||
    (digitos.length <= 10 && esColaDeRelleno(digitos.slice(-3)))
  return dePrueba ? null : 'no se lee como número y no parece de relleno'
}

function motivoDeE164(e164: string, indbloq: Record<string, IndbloqEntry>): string | null {
  const digitos = e164.replace(/\D/g, '')
  if (e164.startsWith('+54')) {
    const nacional = e164.slice(3).replace(/^9/, '')
    if (nacional.length === 10 && /^[1-7]/.test(nacional)) {
      const largo = [8, 7, 6].find((l) => indbloq[nacional.slice(0, l)])
      if (largo === undefined) return null // no figura en ENACOM: no es una línea de nadie
      return `cae en el bloque ${nacional.slice(0, largo)}, que ENACOM asignó`
    }
    // 0800, 0810, 0600: no son de una persona, pero sí de una empresa.
    return esColaDeRelleno(digitos.slice(-4)) || ESCALERA.test(digitos)
      ? null
      : 'no geográfico con cola que no es de relleno'
  }
  const ejemplo =
    ESCALERA.test(digitos) || RESERVADOS.test(digitos) || esColaDeRelleno(digitos.slice(-4))
  return ejemplo ? null : 'extranjero que no parece de ejemplo'
}
