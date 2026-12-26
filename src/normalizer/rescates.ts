/**
 * Las lecturas especiales que normalize.ts prueba aparte de la normal: característica vieja,
 * característica atrás y el 9 después de la característica.
 */

import { conAvisos } from './avisos.ts'
import { caracteristicaVieja } from './caracteristica-vieja.ts'
import { caracteristicaAtras } from './formatos.ts'
import { hasMultipleNumbers, removeExtension, separarEtiquetas } from './helpers.ts'
import { normalizarTalCual } from './leer-tal-cual.ts'
import { exportable, leido } from './resultado.ts'
import type { IndEntry, IndbloqEntry, NormalizeResult } from './types.ts'

/**
 * Característica de antes de 2012, escrita aparte del abonado. Se prueba antes de leer
 * los dígitos juntos: "03488 09-9595" si no se toca sale +543488099595, y el número es
 * +543484099595. Solo queda si ENACOM puede exportar el número armado.
 * Al releer el número actualizado se vuelve a pasar por acá, y no hay vueltas sin fin porque la
 * regla nunca se aplica sobre lo que ella misma armó (lo cuida caracteristica-vieja.test.ts).
 */

export function leerConCaracteristicaVieja(
  rawStr: string,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult | null {
  if (hasMultipleNumbers(separarEtiquetas(rawStr))) return null
  const sinInterno = removeExtension(rawStr)
  const rescate = caracteristicaVieja(sinInterno, indLookup, indbloqData)
  if (!rescate) return null
  const nuevo = normalizarTalCual(
    rescate.digitos + rawStr.slice(sinInterno.length),
    indLookup,
    indbloqData,
  )
  if (!exportable(nuevo) || nuevo.indicativo !== rescate.area) return null
  const certeza = nuevo.certeza === 'Alta' ? 'Media' : nuevo.certeza
  return conAvisos({ ...nuevo, original: rawStr, certeza }, [
    { codigo: 'caracteristica-vieja' },
    ...nuevo.avisos,
  ])
}

/**
 * "29013579 011" y "9113579 0351" se leen mal sin dar error, así que se prueban
 * antes de la lectura normal. Si con la característica adelante tampoco se lee, sigue el camino
 * de siempre.
 */
export function leerConCaracteristicaAtras(
  rawStr: string,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult | null {
  const sinInterno = removeExtension(rawStr)
  const rescate = caracteristicaAtras(sinInterno, indLookup)
  if (!rescate) return null
  const nuevo = normalizarTalCual(
    rescate.digitos + rawStr.slice(sinInterno.length),
    indLookup,
    indbloqData,
  )
  if (!leido(nuevo)) return null
  const certeza = nuevo.certeza === 'Alta' ? 'Media' : nuevo.certeza
  return conAvisos({ ...nuevo, original: rawStr, certeza }, [rescate.aviso, ...nuevo.avisos])
}

/**
 * "0341 9 697-2579" o "+54 341 9 697-2579". Con el 9 suelto y si ENACOM dice que el bloque es
 * celular. En un bloque fijo el 9 contradice al padrón y no se adivina.
 */
export function leerConNueveDespues(
  rawStr: string,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult | null {
  const sinInterno = removeExtension(rawStr)
  const m = sinInterno.match(/^(?:\+\s*54[\s.-]*)?\(?0?(\d{2,4})\)?[\s.-]+9[\s.-]+(\d[\d\s.-]*)$/)
  if (!m || !indLookup[m[1]]) return null
  const nuevo = normalizarTalCual(
    `+54 9 ${m[1]} ${m[2]}${rawStr.slice(sinInterno.length)}`,
    indLookup,
    indbloqData,
  )
  if (!exportable(nuevo) || nuevo.tipo !== 'celular') return null
  return conAvisos({ ...nuevo, original: rawStr, certeza: 'Media' as const }, [
    { codigo: 'nueve-despues' },
    ...nuevo.avisos,
  ])
}
