import { avisos, codigos } from './avisos-para-pruebas.ts'
import { describe, test, expect } from 'vitest'
import { normalizePhone } from './normalize.ts'
import { NUMEROS_DE_SERVICIO } from './numeros-de-servicio.ts'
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
    // El 11 lo puso el normalizador, no quien escribió el número.
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('caracteristica-11-inferida')
    expect(r.error).toBe(false)
  })

  test('con el 11 escrito la certeza sigue en Alta', () => {
    expect(normalize('11 5390-2121').certeza).toBe('Alta')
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

describe('números de EE.UU. y Canadá escritos sin +', () => {
  test.each(['1-212-555-0199', '1 212 555 0199', '1 2125550199', '12125550199'])(
    '%s es probable extranjero, aunque el 1 esté separado',
    (raw) => {
      const r = normalize(raw)
      expect(r.tipo).toBe('probable-extranjero')
      expect(r.e164).toBe('+12125550199')
    },
  )

  test.each(['1234567890', 'abc123def4567890'])(
    '%s no es de EE.UU. ni de Canadá: después del 1 faltan dígitos',
    (raw) => {
      const r = normalize(raw)
      expect(r.error).toBe(true)
      expect(codigos(r)).not.toContain('probable-extranjero')
    },
  )

  test('a un número argentino con un dígito de menos no se le sugiere el +1', () => {
    // 11 + 7 dígitos: 1 y 8 dígitos no es un número de allá.
    const r = normalize('11 2912 123')
    expect(r.error).toBe(true)
    expect(codigos(r)).toContain('longitud-inusual')
    expect(codigos(r)).not.toContain('posible-extranjero')
  })
})

describe('números de servicio de 3 dígitos', () => {
  test.each(['911', '112', '107', '144', '100', '168', '(107)', '1-4-4'])(
    '%s no es un número al que le falten dígitos',
    (raw) => {
      const r = normalize(raw)
      expect(r.error).toBe(true)
      expect(codigos(r)).toEqual(['numero-de-servicio'])
    },
  )

  test.each(Array.from(NUMEROS_DE_SERVICIO))('%s está en la lista y da el aviso', (raw) => {
    expect(codigos(normalize(raw))).toEqual(['numero-de-servicio'])
  })

  // Empezar con 1 no alcanza: solo los que ENACOM asignó son servicios. 132 se dio de baja.
  test.each(['123', '104', '119', '132', '150', '199', '912'])(
    '%s no es un servicio: es un número cortado',
    (raw) => {
      const r = normalize(raw)
      expect(r.error).toBe(true)
      expect(codigos(r)).toEqual(['muy-corto'])
    },
  )

  test('otros números cortos siguen siendo muy cortos', () => {
    expect(codigos(normalize('4512'))).toEqual(['muy-corto'])
  })

  test('todos los de la lista tienen 3 dígitos', () => {
    for (const n of NUMEROS_DE_SERVICIO) expect(n).toMatch(/^\d{3}$/)
  })
})

describe('0800 y similares con dígitos de menos', () => {
  test.each(['0800-357-123', '0810-357-12'])('%s es un error, no un número para revisar', (raw) => {
    const r = normalize(raw)
    expect(r.error).toBe(true)
    expect(codigos(r)).toContain('nacional-incompleto')
  })
})

describe('un número que Excel pudo haber redondeado', () => {
  test('12 o 13 dígitos solos que terminan en 00000 bajan a Media, con aviso', () => {
    const r = normalize('5491153900000')
    expect(r.e164).toBe('+5491153900000')
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('posible-redondeo')
  })

  test('escrito con espacios o guiones no se toca: lo escribió una persona', () => {
    const r = normalize('11 5390-0000')
    expect(codigos(r)).not.toContain('posible-redondeo')
  })
})
