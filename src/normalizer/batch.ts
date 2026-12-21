/**
 * Normalización en tandas para listas grandes.
 *
 * Normalizar decenas de miles de números de una sola vez ocupa el hilo principal y no deja
 * mostrar progreso. En tandas, entre una y otra el entorno puede dibujar y responder, y el
 * resultado es idéntico al de `normalizeList`.
 */

import { normalizePhone } from './normalize.ts'
import type { IndEntry, IndbloqEntry, NormalizeResult } from './types.ts'

interface BatchOptions {
  /** Cuántos números por tanda. 2.000 tarda ~50 ms: no se nota como traba. */
  batchSize?: number
  /** Se llama después de cada tanda con cuántos van y cuántos son en total. */
  onProgress?: (done: number, total: number) => void
  /** Cede el control entre tandas. Inyectable para los tests. */
  yieldToBrowser?: () => Promise<void>
  /** Si devuelve true, se corta antes de la tanda siguiente (quien llama ya no necesita el resultado). */
  isCancelled?: () => boolean
  /** Localidad de cada fila, si quien llama indicó esa columna. Sirve para sugerir la característica. */
  localidades?: Array<string | undefined>
  /** Provincia de cada fila, si hay columna de provincia. Mismo fin que `localidades`, menos preciso. */
  provincias?: Array<string | undefined>
  /** Dirección de cada fila: si trae ciudad y provincia separadas por comas, sirve igual que ambas. */
  direcciones?: Array<string | undefined>
}

/** Toda la lista de una vez, sin pausas. */
export function normalizeList(
  numbers: string[],
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult[] {
  return numbers.map((n) => normalizePhone(n, indLookup, indbloqData))
}

const defaultYield = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

/** Devuelve `null` si se canceló a mitad de camino. */
export async function normalizeInBatches(
  numbers: string[],
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
  {
    batchSize = 2000,
    onProgress,
    yieldToBrowser = defaultYield,
    isCancelled,
    localidades,
    provincias,
    direcciones,
  }: BatchOptions = {},
): Promise<NormalizeResult[] | null> {
  const results: NormalizeResult[] = new Array(numbers.length)
  onProgress?.(0, numbers.length)
  for (let start = 0; start < numbers.length; start += batchSize) {
    if (isCancelled?.()) return null
    const end = Math.min(start + batchSize, numbers.length)
    for (let i = start; i < end; i++)
      results[i] = normalizePhone(
        numbers[i],
        indLookup,
        indbloqData,
        localidades?.[i],
        provincias?.[i],
        direcciones?.[i],
      )
    onProgress?.(end, numbers.length)
    if (end < numbers.length) await yieldToBrowser()
  }
  return results
}
