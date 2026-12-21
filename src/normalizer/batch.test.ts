import { describe, test, expect } from 'vitest'
import { normalizeInBatches, normalizeList } from './batch.ts'
import type { IndEntry, IndbloqEntry } from './types.ts'

// Mock chico de datos ENACOM, igual que en normalize.test.ts.
const indLookup: Record<string, IndEntry> = {
  '11': { localidad: 'capital federal', provincia: 'Buenos Aires', tipo: 'mixto' },
  '351': { localidad: 'cordoba', provincia: 'Córdoba', tipo: 'mixto' },
}
const indbloq: Record<string, IndbloqEntry> = {}

const BASE = ['+54 9 11 1234-5678', '0351 401-4747', '12345', '011 15 4929-4646', '']
const list = (n: number) => Array.from({ length: n }, (_, i) => BASE[i % BASE.length])
const noYield = () => Promise.resolve()

describe('normalizeInBatches', () => {
  test('da exactamente lo mismo que normalizar todo de una', async () => {
    const numbers = list(23)
    const res = await normalizeInBatches(numbers, indLookup, indbloq, {
      batchSize: 5,
      yieldToBrowser: noYield,
    })
    expect(res).toEqual(normalizeList(numbers, indLookup, indbloq))
  })

  test('avisa el progreso después de cada tanda, terminando en el total', async () => {
    const calls: Array<[number, number]> = []
    await normalizeInBatches(list(12), indLookup, indbloq, {
      batchSize: 5,
      yieldToBrowser: noYield,
      onProgress: (done, total) => calls.push([done, total]),
    })
    expect(calls).toEqual([
      [0, 12],
      [5, 12],
      [10, 12],
      [12, 12],
    ])
  })

  test('cede el control entre tandas, pero no después de la última', async () => {
    let yields = 0
    await normalizeInBatches(list(12), indLookup, indbloq, {
      batchSize: 5,
      yieldToBrowser: async () => {
        yields++
      },
    })
    expect(yields).toBe(2)
  })

  test('devuelve null si se cancela a mitad de camino', async () => {
    let batches = 0
    const res = await normalizeInBatches(list(12), indLookup, indbloq, {
      batchSize: 5,
      yieldToBrowser: async () => {
        batches++
      },
      isCancelled: () => batches >= 1,
    })
    expect(res).toBeNull()
  })

  test('una lista vacía devuelve una lista vacía', async () => {
    expect(await normalizeInBatches([], indLookup, indbloq, { yieldToBrowser: noYield })).toEqual(
      [],
    )
  })
})
