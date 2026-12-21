import { describe, expect, test } from 'vitest'
import { normalizePhone } from '.'
import { tablaDePrueba } from './enacom-para-pruebas.ts'

const enacom = tablaDePrueba()

const leer = (entrada: string) => normalizePhone(entrada, enacom.indLookup, enacom.indbloqData)

describe('una fecha no es un teléfono', () => {
  test.each([
    '31/12/2025',
    '31-12-2025',
    '1.2.1999',
    '12/31/2025',
    '2025-12-31',
    '2025/12/31 14:30',
  ])('%s no se exporta', (entrada) => {
    const r = leer(entrada)
    expect(r.error).toBe(true)
    expect(r.avisos).toEqual([{ codigo: 'parece-fecha' }])
  })

  test.each(['4606-8565', '4606 8111', '11-2900-7676', '37093456'])(
    '%s se sigue leyendo',
    (entrada) => expect(leer(entrada).error).toBe(false),
  )
})
