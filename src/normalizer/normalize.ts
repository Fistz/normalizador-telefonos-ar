/**
 * Motor principal: normaliza un número telefónico argentino crudo
 * a formato E.164, identificando indicativo, localidad, provincia y tipo.
 *
 * Maneja: 0800/0810, números extranjeros (+), múltiples números en un mismo
 * campo, sufijos abreviados (1234-5678 / 79), código país, prefijo 9 de
 * celular, prefijo 15 antiguo, 0 inicial argentino, y el 11 (AMBA) cuando
 * un número de 8 dígitos no trae característica.
 */

import { conAvisos } from './avisos.ts'
import { viejaPegada } from './caracteristica-vieja.ts'
import {
  normalizarVarios,
  partirBareEnVarios,
  partirEnDos,
  partirEnVarios,
} from './varios-numeros.ts'
import { FECHA, sinFormatoDePrograma } from './formato-de-entrada.ts'
import { rescatesPosibles } from './formatos.ts'
import { errorResult, quitarRachaDeRelleno, removeExtension } from './helpers.ts'
import { normalizarTalCual } from './leer-tal-cual.ts'
import {
  leerConCaracteristicaAtras,
  leerConCaracteristicaVieja,
  leerConNueveDespues,
} from './rescates.ts'
import { exportable, leido, noFigura } from './resultado.ts'
import { clasificarExtranjero } from './extranjeros.ts'
import { sugerirNumero } from './sugerencias.ts'
import type { IndEntry, IndbloqEntry, NormalizeResult } from './types.ts'

export function normalizePhone(
  raw: string | null | undefined,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
  localidadFila?: string,
  provinciaFila?: string,
  direccionFila?: string,
): NormalizeResult {
  if (raw === null || raw === undefined) return normalizarTalCual(raw, indLookup, indbloqData)
  const limpio = sinFormatoDePrograma(String(raw))
  if (limpio !== String(raw)) {
    const leida = normalizePhone(
      limpio,
      indLookup,
      indbloqData,
      localidadFila,
      provinciaFila,
      direccionFila,
    )
    return { ...leida, original: String(raw).trim() }
  }
  // un salto de línea separa números. Cada renglón se lee por su cuenta (puede traer más
  // de uno). Va antes de limpiar los espacios, que juntan los renglones. Solo cuenta si cada
  // renglón trae un número entero: "0343" y "4471313" en dos renglones son uno solo.
  const renglones = String(raw)
    .split(/[\r\n]+/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (renglones.length >= 2 && renglones.every((l) => (l.match(/\d/g) ?? []).length >= 6)) {
    return normalizarVarios(String(raw).trim(), renglones, indLookup, indbloqData)
  }
  // Los caracteres invisibles de encoding no son parte del número.
  const rawStr = quitarRachaDeRelleno(
    String(raw)
      .replace(/[\u00A0\u00AD\u200B]/g, '')
      .trim(),
  )
  if (FECHA.test(rawStr)) return errorResult(rawStr, { codigo: 'parece-fecha' })
  // Antes de la lectura normal: si no, un bloque de ENACOM encaja con otro número.
  const vieja = leerConCaracteristicaVieja(rawStr, indLookup, indbloqData)
  if (vieja) return vieja
  const atras = leerConCaracteristicaAtras(rawStr, indLookup, indbloqData)
  if (atras) return atras

  const r = normalizarTalCual(raw, indLookup, indbloqData)
  // Dos casos en que los mismos dígitos admiten otra lectura: se avisa, sin cambiar el número.
  if (leido(r)) return avisarVieja(r, rawStr, indLookup, indbloqData)
  if (r.tipo === 'extranjero') {
    return avisarSinCodigo(
      avisarDobleCero(r, rawStr, indLookup, indbloqData),
      rawStr,
      indLookup,
      indbloqData,
    )
  }

  // Va antes del corte de los números con +: es el único formato mal escrito que se rescata ahí.
  const conNueve = leerConNueveDespues(rawStr, indLookup, indbloqData)
  if (conNueve) return conNueve

  // "0011 53971010": un 0 de más delante de la característica. Si era un número del exterior
  // válido ya volvió arriba como extranjero; acá solo se prueba sin ese 0.
  if (/^00[1-9]/.test(rawStr)) {
    const sinUnCero = normalizarTalCual(rawStr.slice(1), indLookup, indbloqData)
    if (!leido(sinUnCero)) return r
    return conAvisos({ ...sinUnCero, original: rawStr }, [
      { codigo: 'doble-cero' },
      ...sinUnCero.avisos,
    ])
  }
  // No se pudo leer tal como vino: se prueban los formatos mal escritos conocidos. Un
  // número con + se escribió a propósito como internacional y no se toca.
  if (rawStr.startsWith('+')) return r
  const sinInterno = removeExtension(rawStr)
  const interno = rawStr.slice(sinInterno.length)
  // "03783191404": la característica vieja pegada. Va después de la lectura normal, que ya
  // falló: si los dígitos juntos fueran un número vigente, ese ganaba.
  const pegada = viejaPegada(sinInterno)
  if (pegada) {
    const actualizado = leerConCaracteristicaVieja(pegada + interno, indLookup, indbloqData)
    if (actualizado) return { ...actualizado, original: rawStr }
  }
  // Es válido entero en otro país: no se le saca el principio para que entre como argentino.
  if (r.tipo === 'probable-extranjero') return r
  // Si ningún rescate da un número asignado, el primero bien armado queda como sugerencia.
  let rescateNoFigura: NormalizeResult | null = null
  for (const rescate of rescatesPosibles(sinInterno, indLookup)) {
    const nuevo = normalizarTalCual(rescate.digitos + interno, indLookup, indbloqData)
    if (noFigura(nuevo) && !rescateNoFigura) {
      rescateNoFigura = conAvisos({ ...nuevo, original: rawStr }, [rescate.aviso, ...nuevo.avisos])
    }
    if (!leido(nuevo)) continue
    const certeza =
      rescate.aviso.codigo === 'area-de-mas'
        ? 'Media'
        : rescate.hastaMedia && nuevo.certeza === 'Alta'
          ? 'Media'
          : nuevo.certeza
    return conAvisos({ ...nuevo, original: rawStr, certeza }, [rescate.aviso, ...nuevo.avisos])
  }
  const aparte = separarTextoFinal(sinInterno)
  if (aparte) {
    const solo = normalizePhone(aparte.numero, indLookup, indbloqData)
    if (exportable(solo)) {
      const certeza = solo.certeza === 'Alta' ? 'Media' : solo.certeza
      return conAvisos({ ...solo, original: rawStr, certeza }, [
        ...solo.avisos,
        { codigo: 'texto-aparte', texto: aparte.texto + interno },
      ])
    }
  }
  const partido =
    partirEnVarios(rawStr, indLookup, indbloqData) ??
    partirEnDos(rawStr, indLookup, indbloqData) ??
    partirBareEnVarios(rawStr, indLookup, indbloqData) ??
    r
  if (!partido.error) return partido
  const propuesta = sugerirNumero(
    rawStr,
    partido,
    localidadFila,
    indLookup,
    indbloqData,
    provinciaFila,
    direccionFila,
  )
  if (!propuesta) return noFigura(partido) || !rescateNoFigura ? partido : rescateNoFigura
  return conAvisos({ ...partido, sugerencia: propuesta.e164 }, [...partido.avisos, propuesta.aviso])
}

/**
 * "0351 422-xxxx (llamar después de las 18)": un número completo y después un texto con dígitos
 * que no son de un teléfono. Null si el texto trae 6 dígitos seguidos o más: puede ser otro número.
 */
function separarTextoFinal(s: string): { numero: string; texto: string } | null {
  for (const { index } of s.matchAll(/\p{L}/gu)) {
    const numero = s.slice(0, index).replace(/\D+$/, '')
    if ((numero.match(/\d/g) ?? []).length < 10) continue
    const texto = s.slice(numero.length).trim()
    return /\d/.test(texto) && !/\d(?:[\s.-]*\d){5}/.test(texto) ? { numero, texto } : null
  }
  return null
}

/**
 * Un 3875 pegado puede ser un celular de la 387 (Salta) o un número de Tartagal con la
 * característica vieja. Gana el número vigente, con certeza Media y la otra lectura en el aviso.
 * Solo con todo pegado: si hay un separador, quien lo escribió ya dijo dónde corta.
 */
function avisarVieja(
  r: NormalizeResult,
  rawStr: string,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult {
  const digitos = removeExtension(rawStr).trim()
  const pegada = /^\d+$/.test(digitos) ? viejaPegada(digitos) : null
  const otra = pegada ? leerConCaracteristicaVieja(pegada, indLookup, indbloqData) : null
  if (!otra || !exportable(otra) || otra.e164 === r.e164) return r
  const certeza = r.certeza === 'Alta' ? 'Media' : r.certeza
  return conAvisos({ ...r, certeza }, [...r.avisos, { codigo: 'otra-lectura', numero: otra.e164 }])
}

/**
 * "+11 4xxx xxxx": con + y sin el 54. Si no existe en ningún otro país y sin el + es un número
 * argentino, se avisa cuál, sin cambiar lo que vino escrito.
 */
function avisarSinCodigo(
  r: NormalizeResult,
  rawStr: string,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult {
  if (!rawStr.startsWith('+') || /^\+\s*54/.test(rawStr)) return r
  if (clasificarExtranjero(rawStr.replace(/\D/g, ''))?.valido) return r
  const otra = normalizarTalCual(rawStr.slice(1), indLookup, indbloqData)
  if (!leido(otra) || !exportable(otra)) return r
  return conAvisos(r, [...r.avisos, { codigo: 'otra-lectura', numero: otra.e164 }])
}

/** "00..." se lee como llamada al exterior, pero puede ser un número argentino con un 0 de más. */
function avisarDobleCero(
  r: NormalizeResult,
  rawStr: string,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult {
  if (!/^00[1-9]\d+$/.test(rawStr)) return r
  const otra = normalizarTalCual(rawStr.slice(1), indLookup, indbloqData)
  if (!exportable(otra)) return r
  return conAvisos(r, [...r.avisos, { codigo: 'otra-lectura', numero: otra.e164 }])
}
