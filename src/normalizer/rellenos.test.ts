import { codigos, internos } from './avisos-para-pruebas.ts'
import { describe, test, expect } from 'vitest'
import { normalizePhone } from './normalize.ts'
import { SIN_TELEFONO } from './helpers.ts'
import type { IndEntry, IndbloqEntry } from './types.ts'

// Rellenos para "no tiene teléfono" y un campo de característica que muchas veces vale
// "0", "1" o ".". Los bloques son copias de los de ENACOM.
const indLookup: Record<string, IndEntry> = {
  '11': { localidad: 'AMBA', provincia: 'Buenos Aires (AMBA)', tipo: 'FIJO/CEL' },
  '351': { localidad: 'Córdoba', provincia: 'Córdoba', tipo: 'FIJO/CEL' },
  '370': { localidad: 'Formosa', provincia: 'Formosa', tipo: 'FIJO/CEL' },
  '380': { localidad: 'La Rioja', provincia: 'La Rioja', tipo: 'FIJO/CEL' },
  '383': { localidad: 'Catamarca', provincia: 'Catamarca', tipo: 'FIJO/CEL' },
  '264': { localidad: 'San Juan', provincia: 'San Juan', tipo: 'FIJO/CEL' },
  '2945': { localidad: 'Esquel', provincia: 'Chubut', tipo: 'FIJO/CEL' },
  '3549': { localidad: 'Cruz del Eje', provincia: 'Córdoba', tipo: 'FIJO/CEL' },
  '3863': { localidad: 'Monteros', provincia: 'Tucumán', tipo: 'FIJO/CEL' },
}

const indbloq: Record<string, IndbloqEntry> = {
  '370413': { localidad: 'Formosa', tipo: 'CEL', indicativo: '370' },
  '383415': { localidad: 'Catamarca', tipo: 'FIJO', indicativo: '383' },
  '386330': { localidad: 'Monteros', tipo: 'FIJO', indicativo: '3863' },
  '113716': { localidad: 'AMBA', tipo: 'CEL', indicativo: '11' },
  '114869': { localidad: 'AMBA', tipo: 'FIJO', indicativo: '11' },
  '3514045': { localidad: 'Córdoba', tipo: 'FIJO', indicativo: '351' },
}

const normalize = (raw: string) => normalizePhone(raw, indLookup, indbloq)

describe('celdas sin teléfono', () => {
  test.each([
    '',
    '   ',
    '0 0',
    '1 1',
    '- -',
    '. .',
    'sn sn',
    'S/N',
    'no posee',
    'Sin teléfono',
    '0000 000000000',
    '0264 9999999',
    '380 99999',
    '3549 3549',
    // La característica y cuatro dígitos con dos alternados: no es un celular de AMBA.
    '3549 9696',
    '02945 000',
    // Grupo que empieza con una característica (370, 380) y 0000 o 9999.
    '3704 0000',
    '3804 9999',
    '3704-0000',
  ])('%j no trae un teléfono', (raw) => {
    const r = normalize(raw)
    expect(r.tipo).toBe(SIN_TELEFONO)
    expect(r.error).toBe(false)
    expect(r.e164).toBe('')
    expect(r.normalizado).toBe('')
    expect(r.certeza).toBe('-')
  })
})

describe('relleno adelante o atrás', () => {
  test.each([
    ['1 3704-130404', '+5493704130404'],
    ['1 03834156565', '+543834156565'],
    ['0 03863-309898', '+543863309898'],
    ['. 0351 4045121', '+543514045121'],
  ])('%s → %s', (raw, e164) => {
    const r = normalize(raw)
    expect(r.error).toBe(false)
    expect(r.e164).toBe(e164)
  })

  test('un 1 suelto adelante no es el código de EE.UU.', () => {
    expect(normalize('1 3704-130404').tipo).not.toMatch(/extranjero/i)
  })

  test('0810 con un 1 de relleno', () => {
    const r = normalize('1 0810-357-1234')
    expect(r.tipo).toBe('0810')
    expect(r.normalizado).toBe('0810-357-1234')
  })

  test('un 0 de relleno atrás no se pega al número', () => {
    const r = normalize('4331234 0')
    expect(r.error).toBe(true)
    expect(r.e164).toBe('')
    expect(codigos(r)).toContain('falta-caracteristica')
  })
})

describe('no romper', () => {
  test('un fijo de AMBA terminado en 0000 sigue siendo un número', () => {
    expect(normalize('4596 0000').tipo).not.toBe(SIN_TELEFONO)
  })

  test('0 15-3716-7676 sigue siendo celular de AMBA', () => {
    expect(normalize('0 15-3716-7676').e164).toBe('+5491137167676')
  })

  test('un interno no es relleno', () => {
    const r = normalize('0351 4045121 Int.104')
    expect(r.e164).toBe('+543514045121')
    expect(internos(r)).toContain('104')
  })

  test('un +1 de verdad sigue siendo de EE.UU.', () => {
    expect(normalize('+1 212 555 0100').tipo).toMatch(/extranjero/i)
  })

  test('un número con los dígitos repetidos pero variados no es relleno', () => {
    expect(normalize('0351 4045121').tipo).not.toBe(SIN_TELEFONO)
  })
})
