/** Números de otro país escritos con + o con 00. */

import { type Aviso, conAvisos } from './avisos.ts'
import { clasificarExtranjero } from './extranjeros.ts'
import { errorResult, identifyCountryCode } from './helpers.ts'
import type { NormalizeResult } from './types.ts'

/** null si no está escrito como internacional, o si es argentino. */
export function leerExtranjero(
  rawStr: string,
  sinInterno: string,
  avisoInterno: Aviso[],
): NormalizeResult | null {
  // Detección de números extranjeros: con + o con 00, el prefijo internacional del plan
  // (Res. SC 46/97, tabla 4.2). El 0054 es un número argentino y sigue el camino de siempre.
  const digitosTodos = sinInterno.replace(/\D/g, '')
  const con00 =
    !rawStr.startsWith('+') && sinInterno.startsWith('00') && !digitosTodos.startsWith('0054')
  if (rawStr.startsWith('+') || con00) {
    const digitsCheck = con00 ? digitosTodos.slice(2) : digitosTodos
    // libphonenumber-js dice si el número es válido para su país y si parece fijo o celular.
    const clasif = digitsCheck.length >= 8 ? clasificarExtranjero(digitsCheck) : null
    if (!digitsCheck.startsWith('54') && rawStr.startsWith('+') && digitsCheck.length < 8) {
      // Ningún número internacional tiene menos de 8 dígitos: es texto con un + adelante.
      return errorResult(rawStr, { codigo: digitsCheck ? 'muy-corto' : 'no-es-telefono' })
    }
    // Con 00 solo cuenta como del exterior si la librería lo da por válido: un 00 de más
    // en un número argentino no tiene que convertirse en uno de otro país.
    if (!digitsCheck.startsWith('54') && (!con00 || clasif?.valido)) {
      const cleaned = '+' + digitsCheck
      const avisos: Aviso[] = [
        { codigo: 'extranjero', ...identifyCountryCode(digitsCheck) },
        { codigo: 'extranjero-verificar' },
      ]
      if (clasif) {
        avisos.push({ codigo: 'libphonenumber', valido: clasif.valido, tipo: clasif.tipo })
      }
      return conAvisos(
        {
          original: rawStr,
          normalizado: cleaned,
          e164: cleaned,
          indicativo: '',
          localidad: '',
          provincia: '',
          tipo: 'extranjero',
          certeza: '-' as const,
          error: false,
        },
        [...avisos, ...avisoInterno],
      )
    }
  }

  return null
}
