/**
 * Formatos mal escritos que se pueden rescatar: la característica repetida, con un
 * dígito de más, escrita después del número, o delante de un 0800/0810/0600/0610.
 *
 * Solo se prueban cuando el número tal como vino no se pudo leer: un número que hoy sale bien
 * nunca pasa por acá. Cada regla devuelve los dígitos como se tendrían que haber escrito, y
 * normalize.ts los vuelve a leer desde cero; si así tampoco salen bien, se descartan.
 */

import type { Aviso } from './avisos.ts'
import type { IndEntry } from './types.ts'

interface Rescate {
  /** Los dígitos como se tendrían que haber escrito. */
  digitos: string
  /** Qué se rescató. */
  aviso: Aviso
  /** Las reglas que adivinan quedan en Media aunque el bloque de ENACOM diga Alta. */
  hastaMedia: boolean
}

const sinCero = (s: string) => s.replace(/^0/, '')

/**
 * Un número nacional completo escrito en el segundo campo: 10 dígitos, o característica + 15
 * + abonado. Se queda con la característica más larga que exista.
 */
function numeroConCaracteristica(
  resto: string,
  indicativos: Record<string, IndEntry>,
): { nacional: string; area: string; con15: boolean } | null {
  let d = resto.replace(/\D/g, '')
  if (d.startsWith('0')) d = d.slice(1)
  if (d.length === 12) {
    for (const n of [4, 3, 2]) {
      const area = d.slice(0, n)
      const local = d.slice(n + 2)
      if (
        indicativos[area] &&
        d.slice(n, n + 2) === '15' &&
        local.length === 10 - n &&
        /^[2-9]/.test(local)
      ) {
        return { nacional: area + local, area, con15: true }
      }
    }
  }
  if (d.length === 10) {
    for (const n of [4, 3, 2]) {
      const area = d.slice(0, n)
      const local = d.slice(n)
      if (indicativos[area] && /^[2-9]/.test(local)) return { nacional: d, area, con15: false }
    }
  }
  return null
}

/**
 * "151149294646", "15-11-4929-4646" y "15.11.4929.4646": el 15 está pegado a la
 * característica. Son 12 dígitos (el 15 y los 10 del plan). Con un espacio lo
 * resuelve la regla de abajo.
 *
 * Un número de EE.UU. o Canadá no entra: tiene 11 dígitos (1 + 10), trae "+" o
 * "00", o el 1 va separado ("1-212…", "1-800…", "1.212…").
 */
function quincePegado(texto: string, indicativos: Record<string, IndEntry>): Rescate | null {
  const t = texto.trim()
  if (/^\+/.test(t) || /^\s*00/.test(t) || /^1[\s.-]/.test(t)) return null
  // El 15 tiene que estar escrito junto. Un espacio ("15 11…") lo cubre la otra regla.
  if (!/^\(?15(?:\d|[.-])/.test(t)) return null
  const digitos = t.replace(/\D/g, '')
  if (digitos.length !== 12 || !digitos.startsWith('15')) return null
  const nacional = digitos.slice(2)
  for (const n of [4, 3, 2]) {
    const area = nacional.slice(0, n)
    const local = nacional.slice(n)
    if (indicativos[area] && local.length === 10 - n && /^[2-9]/.test(local)) {
      return {
        digitos: `${area}15${local}`,
        aviso: { codigo: 'quince-adelante' },
        hastaMedia: true,
      }
    }
  }
  return null
}

// El número local solo, de 6 a 8 dígitos, junto o partido en dos con un guion, un punto o un
// espacio ("6443579", "644-3579", "644 3579"). Sin esto, "644-3579 0351" se leía de corrido
// como un número de Australia.
const NUMERO_SOLO = '(\\d{6,8}|\\d{2,4}[-. ]\\d{3,4})'

/**
 * "xx xxxx xxxx" o "xxx xxx xxxx": diez dígitos con el primer grupo separado por un espacio, como se
 * escribe un número con la característica adelante. Si esa característica no existe en Argentina, no
 * se busca otra en los últimos dígitos: puede ser un número de cualquier otro país.
 */
const caracteristicaAdelante = (texto: string) =>
  /^\(?(?:\d{2}\)? \d{4}|\d{3}\)? \d{3})[-. ]\d{4}$/.test(texto)

/**
 * Los rescates posibles para un número que no se pudo leer, en orden de confianza. Recibe el
 * texto sin el interno, porque las reglas miran dónde está el espacio que separa la
 * característica del número.
 */
export function rescatesPosibles(texto: string, indicativos: Record<string, IndEntry>): Rescate[] {
  const out: Rescate[] = []
  const digitos = texto.replace(/\D/g, '')

  const pegado = quincePegado(texto, indicativos)
  if (pegado) out.push(pegado)

  // "011 0810-357-1234". La característica sobra delante de un 0800, 0810, 0600 o 0610.
  const gratuito = digitos.match(/^0?(\d{2,4})(0[68][01]0\d{7})$/)
  if (gratuito && indicativos[gratuito[1]]) {
    out.push({ digitos: gratuito[2], aviso: { codigo: 'gratuito-de-mas' }, hastaMedia: false })
  }

  // "4412345 0320". Primero el número (6 a 8 dígitos) y después la característica.
  const invertido = texto.trim().match(new RegExp(`^${NUMERO_SOLO}\\s+\\(?0?(\\d{2,4})\\)?$`))
  if (invertido && !caracteristicaAdelante(texto.trim())) {
    const numero = invertido[1].replace(/\D/g, '')
    const caract = invertido[2]
    if (indicativos[caract] && /^[2-9]/.test(numero) && caract.length + numero.length === 10) {
      out.push({ digitos: caract + numero, aviso: { codigo: 'invertidos' }, hastaMedia: true })
    }
  }

  // Las dos reglas siguientes separan el campo de característica del número por el primer espacio.
  const partes = texto.trim().match(/^\(?(\d{2,5})\)?\s+(\S.*)$/)
  if (!partes) return out
  const area = sinCero(partes[1])
  const resto = partes[2].replace(/\D/g, '')

  // "03865 03865-885272". El número ya trae la característica: sobra la del campo de área.
  const restoSinCero = sinCero(resto)
  if (
    indicativos[area] &&
    restoSinCero.length === 10 &&
    restoSinCero.startsWith(area) &&
    area.length + restoSinCero.length > 10
  ) {
    out.push({ digitos: restoSinCero, aviso: { codigo: 'repetida' }, hastaMedia: false })
  }

  // El campo de área sobra porque el número ya trae sus 10 dígitos,
  // con otra característica o con la misma y un 15. "3704 370-4421234" no entra: el campo
  // es la característica verdadera con un dígito de más, y sacarlo inventaría un número.
  const completo = numeroConCaracteristica(resto, indicativos)
  if (completo) {
    const misma = area === completo.area
    const digitoDeMas = area.startsWith(completo.area) && area.length > completo.area.length
    if (area === '15' && !completo.con15) {
      // "15 351 644-3579": se reescribe con el 15 en su lugar, para que se lea como cualquier
      // número con 15 (y en un bloque fijo salga con el aviso quince-en-fijo).
      const local = completo.nacional.slice(completo.area.length)
      out.push({
        digitos: `${completo.area}15${local}`,
        aviso: { codigo: 'quince-adelante' },
        hastaMedia: true,
      })
    } else if ((misma && completo.con15) || (!misma && !digitoDeMas)) {
      out.push({ digitos: completo.nacional, aviso: { codigo: 'area-de-mas' }, hastaMedia: true })
    }
  }

  // "02945 0308484": un 0 de más antes del número. El espacio dice dónde termina la
  // característica, aunque otra más corta empiece igual (294 y 2945).
  if (indicativos[area] && /^0[2-9]/.test(resto) && area.length + resto.length === 11) {
    out.push({
      digitos: area + restoSinCero,
      aviso: { codigo: 'cero-sobrante' },
      hastaMedia: false,
    })
  }

  // "3804 4007373". La característica de 4 no existe, la de 3 sí, y el cuarto dígito es el
  // primero del número repetido.
  if (
    area.length === 4 &&
    !indicativos[area] &&
    indicativos[area.slice(0, 3)] &&
    resto.length === 7 &&
    resto[0] === area[3]
  ) {
    out.push({
      digitos: area.slice(0, 3) + resto,
      aviso: { codigo: 'digito-de-mas' },
      hastaMedia: true,
    })
  }

  return out
}

/**
 * "29013579 011". Un número de AMBA (8 dígitos) con la característica escrita atrás.
 * A diferencia de la regla de invertidos, se prueba ANTES de leer el número tal como vino, porque todos los dígitos
 * juntos se leen mal sin dar error (característica 220 y un 0 de más). Solo con el 0 del 011:
 * sin él ("29013579 11") el número no se lee y lo rescata la regla de invertidos.
 */
function ambaConCaracteristicaAtras(texto: string): Rescate | null {
  const m = texto.trim().match(/^(\d{4})[\s.-]?(\d{4})\s+\(?011\)?$/)
  if (!m || !/^[2-9]/.test(m[1])) return null
  return { digitos: `11${m[1]}${m[2]}`, aviso: { codigo: 'invertidos' }, hastaMedia: true }
}

/**
 * "9113579 0351". Lo mismo que el caso anterior, en cualquier característica: todos los dígitos juntos
 * se leen sin error pero como otro número, así que esa regla nunca llega a probarse. Se exige todo lo
 * que hace inconfundible el formato: dos grupos solos, la característica atrás con su 0 y que
 * exista, un número que no empieza con 0 ni con 1, y entre los dos los 10 dígitos del plan.
 */
export function caracteristicaAtras(
  texto: string,
  indicativos: Record<string, IndEntry>,
): Rescate | null {
  const amba = ambaConCaracteristicaAtras(texto)
  if (amba) return amba
  const m = texto.trim().match(new RegExp(`^${NUMERO_SOLO}\\s+\\(?0(\\d{2,4})\\)?$`))
  if (!m) return null
  const numero = m[1].replace(/\D/g, '')
  const caract = m[2]
  if (!indicativos[caract] || !/^[2-9]/.test(numero) || caract.length + numero.length !== 10) {
    return null
  }
  return { digitos: caract + numero, aviso: { codigo: 'invertidos' }, hastaMedia: true }
}
