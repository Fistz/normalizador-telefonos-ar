/** Lee el número tal como vino: limpieza, celdas vacías, rangos y varios en una celda. */

import { type Aviso, buscarAviso, conAvisos } from './avisos.ts'
import { normalizarVarios } from './varios-numeros.ts'
import {
  allSameDigits,
  errorResult,
  esSinTelefono,
  expandAbbreviatedSuffixes,
  hasMultipleNumbers,
  hasObviousRepetition,
  isCorrupted,
  quitarRachaDeRelleno,
  quitarRelleno,
  quitarRellenoExtra,
  rangoConAl,
  removeExtension,
  separarEtiquetas,
  sinTelefonoResult,
  textoInterno,
} from './helpers.ts'
import { leerArgentino } from './leer-argentino.ts'
import { leerExtranjero } from './leer-extranjero.ts'
import { normalizePhone } from './normalize.ts'
import { leerNumeroNacional } from './numeros-nacionales.ts'
import { NUMEROS_DE_SERVICIO } from './numeros-de-servicio.ts'
import { leerConCaracteristicaVieja } from './rescates.ts'
import { exportable } from './resultado.ts'
import type { IndEntry, IndbloqEntry, NormalizeResult } from './types.ts'

/** Lee el número tal como vino, sin probar formatos mal escritos. */
export function normalizarTalCual(
  raw: string | null | undefined,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult {
  if (raw === null || raw === undefined) return sinTelefonoResult('')

  let rawStr = String(raw).trim()
  // Strip caracteres invisibles de encoding: non-breaking space (\u00A0), soft hyphen (\u00AD), zero-width space (\u200B)
  rawStr = rawStr.replace(/[\u00A0\u00AD\u200B]/g, '').trim()
  rawStr = quitarRachaDeRelleno(rawStr)
  // ningún número internacional empieza con +0. El + está de más y se lee sin él.
  if (/^\+[\s().-]*0/.test(rawStr)) {
    const sinMas = rawStr.replace(/^\+\s*/, '')
    return { ...normalizePhone(sinMas, indLookup, indbloqData), original: rawStr }
  }
  if (!rawStr || ['none', 'nan', '-', 'n/a', ''].includes(rawStr.toLowerCase())) {
    return sinTelefonoResult(rawStr)
  }

  // Validaciones previas
  if (isCorrupted(rawStr)) {
    return errorResult(rawStr, { codigo: 'notacion-cientifica' })
  }

  // Un relleno adelante o atrás no es parte del número: se lee sin él, y la fila conserva lo
  // que se escribió.
  const sinRelleno = quitarRelleno(rawStr)
  if (sinRelleno !== rawStr) {
    const leidoSinRelleno = normalizePhone(sinRelleno, indLookup, indbloqData)
    // "1 212 555 0199": el 1 separado parece un relleno, pero es el código de EE.UU. y Canadá.
    // Si sin él no se lee nada, se lee con él, igual que "1-212-555-0199".
    const todos = rawStr.replace(/\D/g, '')
    if (leidoSinRelleno.error && /^\s*1\s/.test(rawStr) && /^1[2-9]\d{2}[2-9]\d{6}$/.test(todos)) {
      return leerArgentino(rawStr, todos, [], indLookup, indbloqData)
    }
    return { ...leidoSinRelleno, original: rawStr }
  }
  const rellenoExtra = quitarRellenoExtra(rawStr)
  if (rellenoExtra !== rawStr) {
    const releido = normalizePhone(rellenoExtra, indLookup, indbloqData)
    // Solo si el número se lee completo: si no, el relleno no se toca.
    if (exportable(releido)) return { ...releido, original: rawStr }
  }

  if (esSinTelefono(rawStr, indLookup)) return sinTelefonoResult(rawStr)

  // También acá: "3624 194818-194828" se parte por el guion y cada lado entra por este camino,
  // sin pasar de nuevo por normalizePhone.
  const viejaAca = leerConCaracteristicaVieja(rawStr, indLookup, indbloqData)
  if (viejaAca) return viejaAca

  // El interno no es parte del número, pero tampoco se tira: rawStr queda tal como llegó
  // y el interno pasa a Notas en todos los caminos de salida.
  const sinInterno = removeExtension(rawStr)
  const interno = textoInterno(rawStr.slice(sinInterno.length))
  const avisoInterno: Aviso[] = interno ? [{ codigo: 'interno', internos: interno }] : []
  const conResultadoInterno = (r: NormalizeResult): NormalizeResult => {
    // Si algún número de la celda ya lo trae, no se repite.
    if (!interno || buscarAviso(r, 'interno', (a) => a.internos.startsWith(interno))) return r
    return conAvisos(r, [...r.avisos, ...avisoInterno])
  }

  const nacional = leerNumeroNacional(rawStr, sinInterno, avisoInterno)
  if (nacional) return nacional

  const extranjero = leerExtranjero(rawStr, sinInterno, avisoInterno)
  if (extranjero) return extranjero

  // Rango con "al": "4606-3313 al 99" es lo mismo que "/99"; uno largo exporta el primero.
  const rango = rangoConAl(rawStr)
  if (rango) {
    const r = normalizePhone(rango.texto, indLookup, indbloqData)
    if (!rango.hasta) return { ...r, original: rawStr }
    if (!exportable(r)) return { ...r, original: rawStr }
    const certeza = r.certeza === 'Alta' ? 'Media' : r.certeza
    return conAvisos({ ...r, original: rawStr, certeza }, [
      ...r.avisos,
      { codigo: 'rango', hasta: rango.hasta },
    ])
  }

  // Expandir sufijos abreviados: '4594-5555 / 06 / 07'
  const abbreviated = expandAbbreviatedSuffixes(sinInterno)
  if (abbreviated && abbreviated.length >= 2) {
    return conResultadoInterno(normalizarVarios(rawStr, abbreviated, indLookup, indbloqData))
  }

  // Múltiples números en el mismo campo. Las etiquetas ("Guardia:", "(SEDE)") y "|" también
  // los separan. El interno ya se sacó: "int 110 y 140" no es otro teléfono.
  const paraPartir = separarEtiquetas(sinInterno)
  if (hasMultipleNumbers(paraPartir)) {
    const parts = paraPartir.split(/\s*(?::{2,}|[/;])\s*|\s+y\s+|\s+o\s+/i)
    const phoneParts = parts.map((p) => p.trim()).filter((p) => (p.match(/\d/g) ?? []).length >= 4)
    if (phoneParts.length >= 2) {
      return conResultadoInterno(normalizarVarios(rawStr, phoneParts, indLookup, indbloqData))
    }
    return errorResult(rawStr, { codigo: 'varios-en-el-campo' })
  }

  // Extraer solo dígitos
  const digits = sinInterno.replace(/\D/g, '')

  if (digits.length === 0) return errorResult(rawStr, { codigo: 'no-es-telefono' })
  // 911, 112, 107, 144…: números de servicio de 3 dígitos. Se llaman así, sin característica, y
  // no son un teléfono para guardar: no es que les falten dígitos. Solo los que existen: un 123
  // suelto no es un servicio, es un número cortado.
  if (NUMEROS_DE_SERVICIO.has(digits) && /^[\d\s().-]+$/.test(sinInterno)) {
    return errorResult(rawStr, { codigo: 'numero-de-servicio' })
  }
  if (digits.length < 6) return errorResult(rawStr, { codigo: 'muy-corto' })

  if (allSameDigits(digits)) return errorResult(rawStr, { codigo: 'todos-iguales' })
  if (hasObviousRepetition(digits)) return errorResult(rawStr, { codigo: 'patron-repetido' })

  return leerArgentino(rawStr, digits, avisoInterno, indLookup, indbloqData)
}
