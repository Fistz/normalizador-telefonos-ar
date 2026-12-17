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
import { leido, noFigura } from './resultado.ts'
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
  if (leido(r) || r.tipo === 'extranjero') return r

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
