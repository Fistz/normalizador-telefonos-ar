import { avisos, codigos } from './avisos-para-pruebas.ts'
import { describe, test, expect } from 'vitest'
import { normalizePhone } from './normalize.ts'
import type { IndEntry, IndbloqEntry } from './types.ts'

// Números armados con el Plan Fundamental de Numeración (Res. SC 46/97), la Res. SC 124/02 y
// las asignaciones de ENACOM. Los bloques son copias de los de ENACOM.
const indLookup: Record<string, IndEntry> = {
  '11': { localidad: 'AMBA', provincia: 'Buenos Aires (AMBA)', tipo: 'FIJO/CEL' },
  '351': { localidad: 'Córdoba', provincia: 'Córdoba', tipo: 'FIJO/CEL' },
  '221': { localidad: 'La Plata', provincia: 'Buenos Aires', tipo: 'FIJO/CEL' },
  '291': { localidad: 'Bahía Blanca', provincia: 'Buenos Aires', tipo: 'FIJO/CEL' },
}

const indbloq: Record<string, IndbloqEntry> = {
  '291212': { localidad: 'Bahía Blanca', tipo: 'CEL', indicativo: '291' },
  '291556': { localidad: 'Bahía Blanca', tipo: 'FIJO', indicativo: '291' },
  '112912': { localidad: 'AMBA', tipo: 'CEL', indicativo: '11' },
  '112915': { localidad: 'AMBA', tipo: 'CEL', indicativo: '11' },
  '115390': { localidad: 'AMBA', tipo: 'CEL', indicativo: '11' },
  '114153': { localidad: 'AMBA', tipo: 'FIJO', indicativo: '11' },
}

const normalize = (raw: string) => normalizePhone(raw, indLookup, indbloq)

describe('8 dígitos sin característica: solo puede ser AMBA', () => {
  // El número nacional tiene 10 dígitos y la única característica de 2 es el 11. Antes se
  // buscaba el bloque primero y "2912-1234" caía en un bloque de Bahía Blanca (291 212).
  test.each([
    ['2912-1234', '+5491129121234'],
    ['2915-5678', '+5491129155678'],
    ['5390-2121', '+5491153902121'],
  ])('%s → %s', (raw, e164) => {
    const r = normalize(raw)
    expect(r.e164).toBe(e164)
    expect(r.tipo).toBe('celular')
    expect(r.certeza).toBe('Alta')
    expect(r.error).toBe(false)
  })

  test('15 + 6 dígitos es ambiguo: puede ser de cualquier característica de 4', () => {
    const r = normalize('15 42-3456')
    expect(r.error).toBe(true)
    expect(r.e164).toBe('')
    expect(codigos(r)).toContain('falta-caracteristica')
  })

  test('15 + 7 dígitos: falta una característica de 3', () => {
    const r = normalize('15 612-3579')
    expect(r.error).toBe(true)
    expect(codigos(r)).toContain('falta-caracteristica')
  })

  test.each(['612-3579', '12-3707'])('%s: con 7 o 6 dígitos falta la característica', (raw) => {
    const r = normalize(raw)
    expect(r.error).toBe(true)
    expect(codigos(r)).toContain('falta-caracteristica')
  })
})

describe('el largo tiene que ser exacto', () => {
  test('un dígito de más no sale para importar', () => {
    const r = normalize('011 5000-21212')
    expect(r.error).toBe(true)
    expect(r.e164).toBe('')
    expect(avisos(r)).toContainEqual(
      expect.objectContaining({ codigo: 'longitud-inusual', tiene: 9 }),
    )
  })

  test('un dígito de menos no sale para importar', () => {
    const r = normalize('011 1520-212')
    expect(r.error).toBe(true)
    expect(r.e164).toBe('')
  })

  test('el número después de la característica no empieza con 0 ni con 1 (PFNN III.2)', () => {
    const r = normalize('011 1234-5678')
    expect(r.error).toBe(true)
    expect(r.e164).toBe('')
  })

  test('un 0800 corto no sale con confianza Alta', () => {
    const r = normalize('0800-357-123')
    expect(r.certeza).not.toBe('Alta')
    expect(r.e164).toBe('')
  })

  test('un 0800 completo sigue con confianza Alta', () => {
    expect(normalize('0800-357-1234').certeza).toBe('Alta')
  })
})

describe('números del exterior', () => {
  test('00 es el prefijo internacional', () => {
    const r = normalize('00598 99 123 456')
    expect(r.error).toBe(false)
    expect(r.e164).toBe('+59899123456')
  })

  test('texto con un + adelante no es un número', () => {
    // Con un solo dígito no trae un teléfono: no sale para importar ni como extranjero.
    const r = normalize("+cmd|' /C calc'!A0")
    expect(r.tipo).not.toMatch(/extranjero/i)
    expect(r.e164).toBe('')
  })
})

describe('dos números en una celda', () => {
  const r = normalize('011 4153-1234 / 15 5390-2121')

  test('la certeza es la del número menos seguro', () => {
    expect(r.certeza).toBe('Alta')
  })
})
