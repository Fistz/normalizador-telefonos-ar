/**
 * Clasificación de números extranjeros con libphonenumber-js.
 *
 * La numeración argentina sigue viniendo de ENACOM. Para el resto de los países, la librería
 * dice si el número es válido para su país y si parece fijo o celular. El normalizador no decide por eso:
 * lo avisa para que se verifique.
 */

import { parsePhoneNumberFromString } from 'libphonenumber-js/min'

interface ClasificacionExtranjero {
  pais: string
  valido: boolean
  tipo: 'celular' | 'fijo' | 'otro' | 'desconocido'
}

/** `digits` son solo dígitos, sin el "+". Devuelve null si la librería no reconoce el país. */
export function clasificarExtranjero(digits: string): ClasificacionExtranjero | null {
  const numero = parsePhoneNumberFromString(`+${digits}`)
  if (!numero?.country) return null
  const tipoLib = numero.getType()
  const tipo: ClasificacionExtranjero['tipo'] =
    tipoLib === 'MOBILE' || tipoLib === 'FIXED_LINE_OR_MOBILE'
      ? 'celular'
      : tipoLib === 'FIXED_LINE'
        ? 'fijo'
        : tipoLib
          ? 'otro'
          : 'desconocido'
  const pais =
    new Intl.DisplayNames(['es'], { type: 'region' }).of(numero.country) ?? numero.country
  return { pais, valido: numero.isValid(), tipo }
}

/**
 * "55 xxxx xxxx": así se escribe en México un número de una característica de 2 dígitos (55 y 56
 * en Ciudad de México, 33 en Guadalajara, 81 en Monterrey). El primer separador tiene que ser un
 * espacio: "55-xxxx 2291" puede ser un número argentino con la característica atrás.
 */
export const pareceDeMexico = (texto: string) =>
  /^\(?(?:55|56|33|81)\)? \d{4}[ -]\d{4}$/.test(texto.trim())
