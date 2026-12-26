import { codigos, internos } from './avisos-para-pruebas.ts'
/**
 * Escrituras habituales de teléfonos cargados a mano: internos, "+0", característica vieja con
 * código de país y un 9 después de la característica.
 */
import { describe, test, expect } from 'vitest'
import { tablaDePrueba } from './enacom-para-pruebas.ts'
import { normalizePhone } from './normalize.ts'

const { indLookup: ind, indbloqData: ib } = tablaDePrueba()
const normalize = (s: string) => normalizePhone(s, ind, ib)

describe('interno escrito "IN"', () => {
  test.each([
    '+54 11 4606-5505 IN142',
    '+54 11 4606-5505 IN 142',
    '+54 11 4606-5505 - IN. 142',
    '011 4606-5505 IN142',
  ])('%s', (raw) => {
    const r = normalize(raw)
    expect(r.e164).toBe('+541146065505')
    expect(internos(r)).toContain('142')
  })

  test('los dígitos del interno no se pegan al número', () => {
    const r = normalize('011 29046464 IN12')
    expect(r.e164).toBe(normalize('011 29046464').e164)
    expect(internos(r)).toContain('12')
  })
})

describe('"+0" no es un número del exterior', () => {
  test.each([
    ['+0341 607-0808', '0341 607-0808'],
    ['+0 341 607-0808', '0341 607-0808'],
    ['+054 0341 607-0808', '054 0341 607-0808'],
    ['+0054 341 607-0808', '0054 341 607-0808'],
  ])('%s se lee como %s', (conMas, sinMas) => {
    const r = normalize(conMas)
    expect(r.e164).toBe(normalize(sinMas).e164)
    expect(r.e164).toMatch(/^\+549?341/)
    expect(r.original).toBe(conMas)
  })

  test('ningún resultado empieza con +0', () => {
    for (const raw of ['+0223 4 017676', '+03868-475456', '+00 0000 1234', '+011 4934-5555']) {
      expect(normalize(raw).e164).not.toMatch(/^\+0/)
    }
  })

  test('con 00 y el código de otro país sigue siendo del exterior', () => {
    expect(normalize('+0034 612 345 678').e164).toBe('+34612345678')
  })
})

describe('característica vieja con código de país', () => {
  test.each([
    ['+54 2627 071818', '+542604071818'],
    ['+54 02627 071818', '+542604071818'],
    ['54 2627 071818', '+542604071818'],
    ['0054 2627 071818', '+542604071818'],
    ['+54 9 3833 15099345', '+5493834099345'],
    ['+54 9 3833 099345', '+5493834099345'],
    ['+54 3534 503202', '+543537503202'],
  ])('%s → %s', (raw, e164) => {
    const r = normalize(raw)
    expect(r.e164).toBe(e164)
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('caracteristica-vieja')
    expect(r.original).toBe(raw)
  })

  test('una característica de ahora con +54 no cambia', () => {
    const r = normalize('+54 341 607-0808')
    expect(codigos(r)).not.toContain('caracteristica-vieja')
    expect(r.certeza).toBe('Alta')
  })
})

describe('9 después de la característica', () => {
  test.each(['+54 341 9 607-0808', '+54 0341 9 6070808', '+54-341-9-607-0808'])('%s', (raw) => {
    const r = normalize(raw)
    expect(r.e164).toBe('+5493416070808')
    expect(r.tipo).toBe('celular')
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('nueve-despues')
  })

  test('en un bloque fijo se abstiene', () => {
    expect(normalize('+54 11 4606-5505').tipo).toBe('fijo')
    expect(normalize('+54 11 9 4729-0505').e164).toBe('')
  })

  test.each(['0341 9 607-0808', '341 9 6070808'])('sin +54 también: %s', (raw) => {
    const r = normalize(raw)
    expect(r.e164).toBe('+5493416070808')
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('nueve-despues')
  })

  test('con el 9 pegado al número no se adivina', () => {
    expect(normalize('+54 341 96550808').e164).toBe('')
  })
})
