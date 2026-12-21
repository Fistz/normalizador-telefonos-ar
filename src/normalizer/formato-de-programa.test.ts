import { describe, expect, test } from 'vitest'
import { normalizePhone } from '.'
import { tablaDePrueba } from './enacom-para-pruebas.ts'

const enacom = tablaDePrueba()

const leer = (entrada: string) => normalizePhone(entrada, enacom.indLookup, enacom.indbloqData)

describe('lo que agrega un programa', () => {
  test.each(['1153902121.0', '1153902121,00', '１１５３９０２１２１', '１１　５３９０－２１２１'])(
    '%s se lee como 1153902121',
    (entrada) => {
      const r = leer(entrada)
      expect(r.e164).toBe(leer('1153902121').e164)
      expect(r.error).toBe(false)
      expect(r.original).toBe(entrada)
    },
  )

  test('un decimal corto no se toca', () => {
    expect(leer('1500.0').error).toBe(true)
  })
})
