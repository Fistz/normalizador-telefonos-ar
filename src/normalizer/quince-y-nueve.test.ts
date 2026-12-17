import { codigos } from './avisos-para-pruebas.ts'
import { describe, expect, test } from 'vitest'
import { normalizePhone } from './normalize.ts'
import { tablaDePrueba } from './enacom-para-pruebas.ts'

// El 15, el 9 y el 0 de más escritos de varias formas, con la numeración real de ENACOM.
const { indLookup, indbloqData } = tablaDePrueba()
const leer = (s: string) => normalizePhone(s, indLookup, indbloqData)

describe('15 escrito antes de la característica', () => {
  test('en un bloque de celulares sale celular y explica qué pasó', () => {
    const r = leer('15 351 644-3579')
    expect(r).toMatchObject({ e164: '+5493516443579', tipo: 'celular', certeza: 'Media' })
    expect(codigos(r)).toContain('quince-adelante')
  })

  test('en un bloque fijo no pierde el 15: avisa que puede ser celular', () => {
    const r = leer('15 351 449-3579')
    expect(r).toMatchObject({ e164: '+543514493579', tipo: 'fijo', certeza: 'Media' })
    expect(codigos(r)).toContain('quince-en-fijo')
  })
})

describe('escrito con 9 en un bloque fijo', () => {
  test('el aviso no afirma que se escribió un 15', () => {
    const r = leer('+54 9 11 4929-4646')
    expect(r).toMatchObject({ e164: '+541149294646', tipo: 'fijo', certeza: 'Media' })
    expect(codigos(r)).toContain('quince-en-fijo')
  })
})

describe('15 pegado a la característica, sin espacio', () => {
  test.each([
    ['151153914567', '+5491153914567', 'celular'],
    ['15-11-5391-4567', '+5491153914567', 'celular'],
    ['15.11.5391.4567', '+5491153914567', 'celular'],
    ['153516443579', '+5493516443579', 'celular'],
    ['15-351-644-3579', '+5493516443579', 'celular'],
    ['15.351.644.3579', '+5493516443579', 'celular'],
    ['152925421234', '+5492925421234', 'celular'],
    ['15-2925-42-1234', '+5492925421234', 'celular'],
    ['15.2925.42.1234', '+5492925421234', 'celular'],
  ])('%s → %s (%s), en Media', (entrada, e164, tipo) => {
    const r = leer(entrada)
    expect(r).toMatchObject({ e164, tipo, certeza: 'Media', error: false })
    expect(codigos(r)).toContain('quince-adelante')
  })

  test('en un fijo de AMBA, de 3 y de 4 dígitos sale el fijo del bloque', () => {
    for (const [entrada, e164] of [
      ['151149294646', '+541149294646'],
      ['15-11-4929-4646', '+541149294646'],
      ['15.11.4929.4646', '+541149294646'],
      ['153514493579', '+543514493579'],
      ['15-2202-30-3579', '+542202303579'],
    ] as const) {
      const r = leer(entrada)
      expect(r, entrada).toMatchObject({ e164, tipo: 'fijo', certeza: 'Media', error: false })
      expect(codigos(r)).toContain('quince-en-fijo')
      expect(codigos(r)).toContain('quince-adelante')
    }
  })

  test('una característica de 3 que empieza igual que una de 4 no cambia de zona', () => {
    // 3436 es Nogoyá y 343 es Paraná. El bloque 3436123 es de Paraná.
    const r = leer('15-343-600-3707')
    expect(r).toMatchObject({ e164: '+5493436003707', indicativo: '343', tipo: 'celular' })
  })
})

describe('un número de EE.UU. o Canadá no se lee como 15 argentino', () => {
  test.each([
    '1-212-555-0199',
    '1-800-555-0199',
    '+1 212 555 0199',
    '+1-800-555-0199',
    '1.514.555.0199',
    '12125550199',
    '18005550199',
    '1-511-555-0199',
  ])('%s sigue siendo de EE.UU. o Canadá', (entrada) => {
    const r = leer(entrada)
    expect(r.tipo, entrada).toMatch(/extranjero/i)
    expect(r.e164, entrada).toMatch(/^\+1/)
    expect(codigos(r)).not.toContain('quince-adelante')
  })
})

describe('un 0 de más antes del número', () => {
  test('con una característica de 4 que empieza igual que una de 3', () => {
    expect(leer('02945 0308484')).toMatchObject({ e164: '+5492945308484', indicativo: '2945' })
  })
})

describe('características que empiezan igual que otra más corta (298 y 2982)', () => {
  test(
    'todos los bloques de esos códigos se leen con su característica',
    { timeout: 30_000 },
    () => {
      const codigos = Object.keys(indLookup)
      const cortos = codigos.filter((c) => codigos.some((l) => l !== c && l.startsWith(c)))
      const grupo = new Set(codigos.filter((c) => cortos.some((s) => c.startsWith(s))))
      const mal: string[] = []
      for (const [bloque, v] of Object.entries(indbloqData)) {
        if (!grupo.has(v.indicativo)) continue
        const nacional = (bloque + '3579246813').slice(0, 10)
        const local = nacional.slice(v.indicativo.length)
        for (const entrada of [
          `0${v.indicativo} ${local}`,
          nacional,
          `+54 ${v.indicativo} ${local}`,
        ]) {
          const r = leer(entrada)
          if (r.indicativo !== v.indicativo || r.e164.replace(/^\+549?/, '') !== nacional)
            mal.push(entrada)
        }
      }
      expect(grupo.size).toBeGreaterThan(50)
      expect(mal).toEqual([])
    },
  )
})
