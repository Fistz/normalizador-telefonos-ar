import { avisos, codigos } from './avisos-para-pruebas.ts'
import { describe, test, expect } from 'vitest'
import { normalizePhone } from './normalize.ts'
import type { IndEntry, IndbloqEntry } from './types.ts'

// Mock chico de datos ENACOM: solo los indicativos que necesitan los tests.
// La función productiva usa el JSON completo pero acá basta con esto.
const indLookup: Record<string, IndEntry> = {
  '11': { localidad: 'capital federal', provincia: 'Buenos Aires', tipo: 'mixto' },
  '351': { localidad: 'cordoba', provincia: 'Córdoba', tipo: 'mixto' },
  '261': { localidad: 'mendoza', provincia: 'Mendoza', tipo: 'mixto' },
}

const indbloq: Record<string, IndbloqEntry> = {}

describe('normalizePhone - entradas inválidas', () => {
  // Una celda vacía no trae un teléfono: no es un error ni hay nada que revisar.
  test('un string vacío es una fila sin teléfono', () => {
    const r = normalizePhone('', indLookup, indbloq)
    expect(r.tipo).toBe('sin-telefono')
    expect(r.e164).toBe('')
  })

  test('null es una fila sin teléfono', () => {
    const r = normalizePhone(null, indLookup, indbloq)
    expect(r.tipo).toBe('sin-telefono')
    expect(r.e164).toBe('')
  })

  test('devuelve error con notación científica de Excel', () => {
    const r = normalizePhone('1.23E+10', indLookup, indbloq)
    expect(r.error).toBe(true)
    expect(codigos(r)).toContain('notacion-cientifica')
  })

  test('devuelve error con string muy corto', () => {
    const r = normalizePhone('123', indLookup, indbloq)
    expect(r.error).toBe(true)
  })
})

describe('normalizePhone - números argentinos', () => {
  test('reconoce celular AMBA con prefijo +54 9 11', () => {
    const r = normalizePhone('+54 9 11 5391-4567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toBe('celular')
    expect(r.indicativo).toBe('11')
    expect(r.provincia).toBe('Buenos Aires')
    expect(r.e164).toBe('+5491153914567')
  })

  test('reconoce fijo de Córdoba con +54 351', () => {
    const r = normalizePhone('+54 351 409-4567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toBe('fijo')
    expect(r.indicativo).toBe('351')
    expect(r.provincia).toBe('Córdoba')
  })

  test('reconoce celular formato antiguo con 15 (011 15)', () => {
    const r = normalizePhone('011 15 5391-4567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toBe('celular')
    expect(r.indicativo).toBe('11')
  })

  test('infiere AMBA con 8 dígitos sueltos', () => {
    const r = normalizePhone('53914567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.indicativo).toBe('11')
    expect(codigos(r)).toContain('caracteristica-11-inferida')
  })
})

describe('normalizePhone - casos especiales', () => {
  test('reconoce 0800', () => {
    const r = normalizePhone('0800-357-1234', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toBe('0800')
    expect(r.indicativo).toBe('0800')
  })

  test('marca número extranjero con + explícito', () => {
    const r = normalizePhone('+1 555 123 4567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toBe('extranjero')
  })
})

describe('normalizePhone - nuevos comportamientos', () => {
  test('strip de non-breaking space (U+00A0) antes de procesar', () => {
    const r = normalizePhone('+54 9 11 5391-4567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toBe('celular')
    expect(r.indicativo).toBe('11')
  })

  test('strip de zero-width space (U+200B) antes de procesar', () => {
    const r = normalizePhone('0800​-123-4567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toBe('0800')
  })

  test('detecta 0800 con prefijo +54', () => {
    const r = normalizePhone('+54 0800-357-1234', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toBe('0800')
    expect(r.indicativo).toBe('0800')
  })

  test('detecta 0810 con prefijo +54', () => {
    const r = normalizePhone('+54 0810-357-1234', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toBe('0810')
    expect(r.indicativo).toBe('0810')
  })

  test('detecta 0810 sin prefijo de país', () => {
    const r = normalizePhone('0810-357-1234', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toBe('0810')
  })
})

// ENACOM: el número nacional tiene 10 dígitos y el 8 inicial es numeración no geográfica
// (por ejemplo, 800.333.1234). El 0 de adelante es el prefijo para discar dentro del país,
// así que el E.164 es +54 seguido de esos 10 dígitos, sin el 0.
describe('normalizePhone - E.164 de los 0800 y 0810', () => {
  test.each([
    ['0800-357-1234', '+548003571234', '0800'],
    ['0800 357 1234', '+548003571234', '0800'],
    ['08003571234', '+548003571234', '0800'],
    ['+54 0800-357-1234', '+548003571234', '0800'],
    ['+54 800 357 1234', '+548003571234', '0800'],
    ['0810-357-1234', '+548103571234', '0810'],
    ['+54 810 357 1234', '+548103571234', '0810'],
  ])('%s → %s', (raw, e164, tipo) => {
    const r = normalizePhone(raw, indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toBe(tipo)
    expect(r.e164).toBe(e164)
    expect(codigos(r)).toContain('numero-nacional')
  })

  test.each(['0800-357-123', '0800-357-12345'])(
    '%s no tiene los 10 dígitos del plan: queda sin E.164 y explicado',
    (raw) => {
      const r = normalizePhone(raw, indLookup, indbloq)
      expect(r.error).toBe(false)
      expect(r.tipo).toBe('0800')
      expect(r.e164).toBe('')
      expect(codigos(r)).toContain('nacional-con-otro-largo')
    },
  )

  test('heurística extranjero sin +: número español (34...)', () => {
    const r = normalizePhone('34612345678', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toContain('extranjero')
    expect(avisos(r)).toContainEqual(expect.objectContaining({ pais: 'España' }))
  })

  test('heurística extranjero sin +: número brasileño (55...)', () => {
    // Fijo brasileño: 55 (país) + 11 (área SP) + 37172727 (local) = 12 dígitos
    const r = normalizePhone('551134567890', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.tipo).toContain('extranjero')
    expect(avisos(r)).toContainEqual(expect.objectContaining({ pais: 'Brasil' }))
  })
})

describe('normalizePhone - reglas de corrección (R1–R4)', () => {
  // ── R1: Doble código de país (5454...) ──────────────────────────────────

  test('R1: corrige 5454 duplicado en celular AMBA', () => {
    // 5454 + 9 (celular) + 11 (área) + 53914567 (local) = 15 dígitos
    const r = normalizePhone('545491153914567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.indicativo).toBe('11')
    expect(r.tipo).toBe('celular')
    expect(avisos(r)).toContainEqual({ codigo: 'regla', regla: 'R1' })
  })

  test('R1: corrige 5454 duplicado en fijo Córdoba', () => {
    // 5454 + 351 (área) + 4234567 (local) = 14 dígitos
    const r = normalizePhone('54543514094567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.indicativo).toBe('351')
    expect(r.tipo).toBe('fijo')
    expect(avisos(r)).toContainEqual({ codigo: 'regla', regla: 'R1' })
  })

  test('R1: no toca número válido que no empieza con 5454', () => {
    // Número normal +54 9 11 — no debe activar R1
    const r = normalizePhone('+54 9 11 5391-4567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(avisos(r)).not.toContainEqual({ codigo: 'regla', regla: 'R1' })
  })

  // ── R2: Nueve duplicado (5499...) ───────────────────────────────────────

  test('R2: corrige 9 duplicado en celular Mendoza', () => {
    // 5499 + 261 (área) + 4518080 (local) = 14 dígitos
    const r = normalizePhone('54992614738080', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.indicativo).toBe('261')
    expect(r.tipo).toBe('celular')
    expect(avisos(r)).toContainEqual({ codigo: 'regla', regla: 'R2' })
  })

  test('R2: corrige 9 duplicado en celular AMBA', () => {
    // 5499 + 11 (área) + 53914567 (local) = 14 dígitos
    const r = normalizePhone('54991153914567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.indicativo).toBe('11')
    expect(r.tipo).toBe('celular')
    expect(avisos(r)).toContainEqual({ codigo: 'regla', regla: 'R2' })
  })

  test('R2: no toca número válido que no empieza con 5499', () => {
    // Celular Mendoza normal: 549 + 261 + 4518080 = 13 dígitos
    const r = normalizePhone('5492614738080', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(avisos(r)).not.toContainEqual({ codigo: 'regla', regla: 'R2' })
  })

  // ── R3: Cero sobrante en fijo (540X...) ─────────────────────────────────

  test('R3: corrige cero sobrante en fijo Mendoza', () => {
    // 540 + 261 (área) + 4333579 (local) = 13 dígitos
    const r = normalizePhone('5402614093579', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.indicativo).toBe('261')
    expect(r.tipo).toBe('fijo')
    expect(avisos(r)).toContainEqual({ codigo: 'regla', regla: 'R3' })
  })

  test('R3: corrige cero sobrante en fijo Córdoba', () => {
    // 540 + 351 (área) + 4234567 (local) = 13 dígitos
    const r = normalizePhone('5403514094567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.indicativo).toBe('351')
    expect(r.tipo).toBe('fijo')
    expect(avisos(r)).toContainEqual({ codigo: 'regla', regla: 'R3' })
  })

  test('R3: NO corrige si el resultado sería área 11 (BA excluida)', () => {
    // 54011 + 53914567 = 5401153914567 → R3 lo excluye porque produce área 11
    // El número debe procesar por la vía normal (puede ser válido o error, pero sin R3)
    const r = normalizePhone('5401153914567', indLookup, indbloq)
    expect(avisos(r)).not.toContainEqual({ codigo: 'regla', regla: 'R3' })
  })

  // ── R4: Cero sobrante en celular (5490X...) ─────────────────────────────

  test('R4: corrige cero sobrante en celular Mendoza', () => {
    // 5490 + 261 (área) + 4518080 (local) = 14 dígitos
    const r = normalizePhone('54902614738080', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.indicativo).toBe('261')
    expect(r.tipo).toBe('celular')
    expect(avisos(r)).toContainEqual({ codigo: 'regla', regla: 'R4' })
  })

  test('R4: corrige cero sobrante en celular AMBA', () => {
    // 5490 + 11 (área) + 53914567 (local) = 14 dígitos
    const r = normalizePhone('54901153914567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(r.indicativo).toBe('11')
    expect(r.tipo).toBe('celular')
    expect(avisos(r)).toContainEqual({ codigo: 'regla', regla: 'R4' })
  })

  test('R4: no toca número válido que no empieza con 5490', () => {
    // Celular AMBA normal: 549 + 11 + 53914567 = 13 dígitos
    const r = normalizePhone('5491153914567', indLookup, indbloq)
    expect(r.error).toBe(false)
    expect(avisos(r)).not.toContainEqual({ codigo: 'regla', regla: 'R4' })
  })
})
