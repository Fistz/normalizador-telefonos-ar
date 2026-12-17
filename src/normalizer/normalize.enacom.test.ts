import { codigos, internos } from './avisos-para-pruebas.ts'
import { describe, test, expect } from 'vitest'
import { normalizePhone } from './normalize.ts'
import type { IndEntry, IndbloqEntry } from './types.ts'

// Bloques copiados del JSON real de ENACOM. A diferencia de normalize.test.ts, estos tests
// pasan por el cruce con los bloques, que es lo que decide el tipo y la confianza.
const indLookup: Record<string, IndEntry> = {
  '11': { localidad: 'Amba', provincia: 'Buenos Aires (AMBA)', tipo: 'FIJO/CEL' },
  '341': { localidad: 'Rosario', provincia: 'Santa Fe', tipo: 'FIJO/CEL' },
  '343': { localidad: 'Parana', provincia: 'Entre Rios', tipo: 'FIJO/CEL' },
  '3435': { localidad: 'Nogoya', provincia: '', tipo: 'FIJO/CEL' },
  '261': { localidad: 'Mendoza', provincia: 'Mendoza', tipo: 'FIJO/CEL' },
  '2925': { localidad: 'Villa Iris', provincia: 'Buenos Aires', tipo: 'FIJO/CEL' },
}

const indbloq: Record<string, IndbloqEntry> = {
  '341607': { localidad: 'ROSARIO', tipo: 'CEL', indicativo: '341' },
  '114929': { localidad: 'AMBA', tipo: 'FIJO', indicativo: '11' },
  '343547': { localidad: 'PARANA', tipo: 'CEL', indicativo: '343' },
  '2925421': { localidad: 'Bernasconi', tipo: 'CEL', indicativo: '2925', provincia: 'La Pampa' },
  '292541': { localidad: 'Villa Iris', tipo: 'FIJO', indicativo: '2925' },
}

const normalize = (raw: string) => normalizePhone(raw, indLookup, indbloq)

describe('normalizePhone - el 15 y los bloques de ENACOM', () => {
  test.each([
    '341 15 607-0808',
    '0341 15 607-0808',
    '+5493416070808',
    '0341 607-0808',
    '+54 9 341 15 607 0808',
  ])('%s da el mismo celular con confianza alta', (raw) => {
    const r = normalize(raw)
    expect(r.normalizado).toBe('+5493416070808')
    expect(r.tipo).toBe('celular')
    expect(r.certeza).toBe('Alta')
  })

  test('un 15 no se confunde con un bloque de otra característica', () => {
    const r = normalize('03435 15 402515')
    expect(r.normalizado).toBe('+5493435402515')
    expect(r.indicativo).toBe('3435')
    expect(r.tipo).toBe('celular')
  })

  test.each(['011 15 4929-4646', '+5491149294646', '15 4929 4646'])(
    '%s está escrito como celular en un bloque fijo: se exporta como fijo, sin el 9',
    (raw) => {
      const r = normalize(raw)
      expect(r.normalizado).toBe('+541149294646')
      expect(r.e164).toBe('+541149294646')
      expect(r.tipo).toBe('fijo')
      expect(r.certeza).toBe('Media')
      expect(codigos(r)).toContain('quince-en-fijo')
    },
  )

  test('13 dígitos con 9 sin característica y 15 sigue siendo un error', () => {
    expect(normalize('9364431234567').error).toBe(true)
  })

  test('un fijo escrito como fijo sigue con confianza alta', () => {
    const r = normalize('011 4929-4646')
    expect(r.tipo).toBe('fijo')
    expect(r.certeza).toBe('Alta')
  })
})

describe('normalizePhone - provincia del pueblo', () => {
  test('un pueblo de otra provincia muestra la suya, no la de su característica', () => {
    const r = normalize('02925 42-1234')
    expect(r.localidad).toBe('Bernasconi')
    expect(r.provincia).toBe('La Pampa')
  })

  test('un pueblo de la misma provincia usa la de la característica', () => {
    const r = normalize('02925 41-1234')
    expect(r.localidad).toBe('Villa Iris')
    expect(r.provincia).toBe('Buenos Aires')
  })
})

describe('normalizePhone - interno', () => {
  test.each([
    ['261 4003456 int 12', '12'],
    ['261 4003456 int: 12', '12'],
    ['261 4003456 (int 12)', '12'],
    ['261 4003456 X 12', '12'],
    ['261 4003456 / int 12', '12'],
  ])('%s no pega el interno al número y lo deja en la nota', (raw, interno) => {
    const r = normalize(raw)
    expect(r.normalizado).toBe('+542614003456')
    expect(internos(r)).toContain(interno)
    expect(r.original).toBe(raw)
  })

  test('un 0800 con interno no suma esos dígitos', () => {
    const r = normalize('0800 357 1234 int 12')
    expect(r.normalizado).toBe('0800-357-1234')
    expect(internos(r)).toContain('12')
    expect(r.original).toBe('0800 357 1234 int 12')
  })

  test('un extranjero con interno no suma esos dígitos', () => {
    const r = normalize('+1 555 123 4567 int 12')
    expect(r.normalizado).toBe('+15551234567')
    expect(internos(r)).toContain('12')
  })

  test('sin interno no se agrega nada a la nota', () => {
    expect(internos(normalize('341 607 0808'))).toEqual([])
  })

  test('sufijos abreviados de verdad siguen funcionando', () => {
    expect(normalize('11 4929-1234 / 12').normalizado).toBe('+541149291234 | +541149291212')
  })
})
