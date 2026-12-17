import { describe, test, expect } from 'vitest'
import type { NormalizeResult } from './types.ts'
import {
  removeExtension,
  isCorrupted,
  hasMultipleNumbers,
  expandAbbreviatedSuffixes,
  allSameDigits,
  hasObviousRepetition,
  identifyCountryCode,
  errorResult,
  multiResult,
  quitarRachaDeRelleno,
} from './helpers.ts'

// ─── removeExtension ──────────────────────────────────────────────────────────

describe('removeExtension', () => {
  test('elimina sufijo "interno N"', () => {
    expect(removeExtension('1234-5678 interno 23')).toBe('1234-5678')
  })

  test('elimina sufijo "int. N"', () => {
    expect(removeExtension('1234-5678 int. 5')).toBe('1234-5678')
  })

  test('elimina sufijo "int N" (sin punto)', () => {
    expect(removeExtension('1234-5678 int 5')).toBe('1234-5678')
  })

  test('elimina sufijo "anexo N"', () => {
    expect(removeExtension('1234-5678 anexo 12')).toBe('1234-5678')
  })

  test('elimina sufijo "ext N"', () => {
    expect(removeExtension('1234-5678 ext 456')).toBe('1234-5678')
  })

  test('elimina sufijo "extension N"', () => {
    expect(removeExtension('1234-5678 extension 1')).toBe('1234-5678')
  })

  test('elimina sufijo "#N"', () => {
    expect(removeExtension('1234-5678 #5')).toBe('1234-5678')
  })

  test('elimina sufijo "x N"', () => {
    expect(removeExtension('1234-5678 x 3')).toBe('1234-5678')
  })

  test('no modifica string sin extensión', () => {
    expect(removeExtension('1234-5678')).toBe('1234-5678')
  })
})

// ─── quitarRachaDeRelleno ───────────────────────────────────────────────

describe('quitarRachaDeRelleno', () => {
  test('saca una racha de guiones sueltos al final', () => {
    expect(quitarRachaDeRelleno('011 6632-8686 INTERNO 3207----------')).toBe(
      '011 6632-8686 INTERNO 3207',
    )
  })

  test('saca una racha de puntos', () => {
    expect(quitarRachaDeRelleno('011 4152-4666....')).toBe('011 4152-4666')
  })

  test('no toca un solo guión, que separa partes de un número', () => {
    expect(quitarRachaDeRelleno('4606-7272')).toBe('4606-7272')
  })

  test('no toca una sola barra, que separa un número del siguiente', () => {
    expect(quitarRachaDeRelleno('4343579 / int 2026')).toBe('4343579 / int 2026')
  })

  test('no toca una racha corta (2 repeticiones)', () => {
    expect(quitarRachaDeRelleno('4606-7272--')).toBe('4606-7272--')
  })
})

// ─── isCorrupted ──────────────────────────────────────────────────────────────

describe('isCorrupted', () => {
  test('detecta notación científica con E mayúscula', () => {
    expect(isCorrupted('1.23E+10')).toBe(true)
  })

  test('detecta notación científica con e minúscula', () => {
    expect(isCorrupted('1.5e-3')).toBe(true)
  })

  test('detecta error de Excel #REF', () => {
    expect(isCorrupted('#REF')).toBe(true)
  })

  test('detecta error de Excel #VALUE', () => {
    expect(isCorrupted('#VALUE!')).toBe(true)
  })

  test('detecta error de Excel #N/A', () => {
    expect(isCorrupted('#N/A')).toBe(true)
  })

  test('detecta error de Excel #DIV', () => {
    expect(isCorrupted('#DIV/0!')).toBe(true)
  })

  test('detecta error de Excel #NULL', () => {
    expect(isCorrupted('#NULL!')).toBe(true)
  })

  test('no marca número normal como corrupto', () => {
    expect(isCorrupted('1137172727')).toBe(false)
  })

  test('no marca texto sin errores como corrupto', () => {
    expect(isCorrupted('texto normal')).toBe(false)
  })
})

// ─── hasMultipleNumbers ───────────────────────────────────────────────────────

describe('hasMultipleNumbers', () => {
  test('detecta dos números separados por /', () => {
    expect(hasMultipleNumbers('11 1234-5678 / 11 8765-4321')).toBe(true)
  })

  test('detecta dos números separados por ;', () => {
    expect(hasMultipleNumbers('11 1234-5678 ; 11 8765-4321')).toBe(true)
  })

  test('detecta dos números separados por "y"', () => {
    expect(hasMultipleNumbers('11 1234-5678 y 11 8765-4321')).toBe(true)
  })

  test('detecta dos números separados por "o"', () => {
    expect(hasMultipleNumbers('11 1234-5678 o 11 8765-4321')).toBe(true)
  })

  test('no detecta múltiples en string con un solo número', () => {
    expect(hasMultipleNumbers('11 1234-5678')).toBe(false)
  })

  test('no detecta múltiples cuando el segundo segmento tiene menos de 4 dígitos', () => {
    // "90" solo tiene 2 dígitos: es un sufijo abreviado, no un número independiente
    expect(hasMultipleNumbers('11 1234-5678 / 90')).toBe(false)
  })
})

// ─── expandAbbreviatedSuffixes ────────────────────────────────────────────────

describe('expandAbbreviatedSuffixes', () => {
  test('expande sufijo corto de 2 dígitos', () => {
    // "4155-1424/01" → el 00 final se reemplaza por 01
    const result = expandAbbreviatedSuffixes('4155-1234/12')
    expect(result).toEqual(['4155-1234', '41551212'])
  })

  test('expande múltiples sufijos cortos', () => {
    const result = expandAbbreviatedSuffixes('4155-1212/34/12')
    expect(result).toEqual(['4155-1212', '41551234', '41551212'])
  })

  test('incluye sufijo largo sin modificar', () => {
    // El sufijo largo (4+ dígitos) se conserva tal cual; el corto sigue expandiéndose
    const result = expandAbbreviatedSuffixes('1234567/90/0987654321')
    expect(result).toEqual(['1234567', '1234590', '0987654321'])
  })

  test('un sufijo de 4 dígitos reemplaza los últimos 4', () => {
    expect(expandAbbreviatedSuffixes('011 4152-3292/3434')).toEqual([
      '011 4152-3292',
      '01141523434',
    ])
  })

  test('4 dígitos que empiezan con 0 también son los últimos del número anterior', () => {
    // "0221" solo no es un teléfono de La Plata: le falta el número entero.
    expect(expandAbbreviatedSuffixes('4152-3292/0221')).toEqual(['4152-3292', '41520221'])
  })

  test('devuelve null cuando no hay separador', () => {
    expect(expandAbbreviatedSuffixes('1234567890')).toBeNull()
  })

  test('devuelve null cuando la base tiene menos de 6 dígitos', () => {
    expect(expandAbbreviatedSuffixes('1234/56')).toBeNull()
  })

  test('devuelve null cuando el sufijo no tiene dígitos', () => {
    expect(expandAbbreviatedSuffixes('1234567/abc')).toBeNull()
  })

  test('devuelve null cuando todos los sufijos son largos (ninguno corto)', () => {
    expect(expandAbbreviatedSuffixes('1234567/0987654321')).toBeNull()
  })
})

// ─── allSameDigits ────────────────────────────────────────────────────────────

describe('allSameDigits', () => {
  test('detecta todos los dígitos iguales (unos)', () => {
    expect(allSameDigits('1111')).toBe(true)
  })

  test('detecta todos los dígitos iguales (ceros)', () => {
    expect(allSameDigits('0000000000')).toBe(true)
  })

  test('detecta un solo dígito como válido', () => {
    expect(allSameDigits('5')).toBe(true)
  })

  test('devuelve false para dígitos distintos', () => {
    expect(allSameDigits('1234')).toBe(false)
  })

  test('devuelve false para string vacío', () => {
    expect(allSameDigits('')).toBe(false)
  })
})

// ─── hasObviousRepetition ─────────────────────────────────────────────────────

describe('hasObviousRepetition', () => {
  test('detecta patrón de 2 dígitos repetido 3 veces', () => {
    expect(hasObviousRepetition('121212')).toBe(true)
  })

  test('detecta patrón de 3 dígitos repetido 3 veces', () => {
    expect(hasObviousRepetition('123123123')).toBe(true)
  })

  test('detecta patrón de 4 dígitos repetido 3 veces', () => {
    expect(hasObviousRepetition('123412341234')).toBe(true)
  })

  test('no detecta repetición en número real (10 dígitos variados)', () => {
    expect(hasObviousRepetition('1137172727')).toBe(false)
  })

  test('no detecta repetición cuando el patrón se repite solo 2 veces', () => {
    // "12341234" tiene "1234" dos veces, pero se necesitan al menos 3 repeticiones
    expect(hasObviousRepetition('12341234')).toBe(false)
  })

  test('devuelve false para strings de menos de 6 caracteres', () => {
    expect(hasObviousRepetition('12121')).toBe(false)
  })
})

// ─── identifyCountryCode ──────────────────────────────────────────────────────

describe('identifyCountryCode', () => {
  test('identifica código 1 (EE.UU./Canadá)', () => {
    expect(identifyCountryCode('12125551234')).toEqual({ prefijo: '1', pais: 'EE.UU./Canadá' })
  })

  test('identifica código 52 (México)', () => {
    // Empieza con 52; el código de 3 dígitos "525" no está en la tabla
    expect(identifyCountryCode('525512345678')).toEqual({ prefijo: '52', pais: 'México' })
  })

  test('devuelve formato genérico para código desconocido', () => {
    expect(identifyCountryCode('99912345678')).toEqual({ prefijo: '999' })
  })
})

// ─── errorResult ──────────────────────────────────────────────────────────────

describe('errorResult', () => {
  test('construye resultado con error = true', () => {
    const r = errorResult('abc', { codigo: 'muy-corto' })
    expect(r.error).toBe(true)
  })

  test('incluye el motivo en los avisos', () => {
    const r = errorResult('abc', { codigo: 'muy-corto' })
    expect(r.avisos).toEqual([{ codigo: 'muy-corto' }])
  })

  test('conserva el valor original en el campo original', () => {
    const r = errorResult('0800-PIZZA', { codigo: 'muy-corto' })
    expect(r.original).toBe('0800-PIZZA')
  })

  test('deja e164 vacío', () => {
    const r = errorResult('abc', { codigo: 'muy-corto' })
    expect(r.e164).toBe('')
  })
})

// ─── multiResult ──────────────────────────────────────────────────────────────

// Factory para construir NormalizeResult sin repetir boilerplate en cada test
function makeResult(overrides: Partial<NormalizeResult> & { error: boolean }): NormalizeResult {
  return {
    original: '',
    normalizado: '',
    e164: '',
    indicativo: '',
    localidad: '',
    provincia: '',
    tipo: '',
    certeza: '-',
    avisos: [],
    ...overrides,
  }
}

describe('multiResult', () => {
  test('error = false cuando al menos un sub-resultado es exitoso', () => {
    const subs = [
      makeResult({ error: false, certeza: 'Alta' }),
      makeResult({ error: false, certeza: 'Alta' }),
    ]
    expect(multiResult('raw', subs).error).toBe(false)
  })

  test('error = true cuando todos los sub-resultados fallaron', () => {
    const subs = [makeResult({ error: true }), makeResult({ error: true })]
    expect(multiResult('raw', subs).error).toBe(true)
  })

  test('error = false cuando hay mezcla de exitoso y fallido', () => {
    const subs = [makeResult({ error: false, certeza: 'Alta' }), makeResult({ error: true })]
    expect(multiResult('raw', subs).error).toBe(false)
  })

  test('conserva el valor raw en el campo original', () => {
    const subs = [makeResult({ error: false, certeza: 'Alta' })]
    expect(multiResult('el raw original', subs).original).toBe('el raw original')
  })

  test('une campos de distintas provincias con " | "', () => {
    const subs = [
      makeResult({ error: false, certeza: 'Alta', provincia: 'Buenos Aires' }),
      makeResult({ error: false, certeza: 'Alta', provincia: 'Córdoba' }),
    ]
    expect(multiResult('raw', subs).provincia).toBe('Buenos Aires | Córdoba')
  })

  test('deduplica campos cuando los sub-resultados tienen la misma provincia', () => {
    const subs = [
      makeResult({ error: false, certeza: 'Alta', provincia: 'Buenos Aires' }),
      makeResult({ error: false, certeza: 'Alta', provincia: 'Buenos Aires' }),
    ]
    expect(multiResult('raw', subs).provincia).toBe('Buenos Aires')
  })

  test('característica y localidad quedan alineadas con los números', () => {
    const subs = [
      makeResult({
        error: false,
        certeza: 'Alta',
        e164: '+5493446394777',
        normalizado: '+5493446394777',
        indicativo: '3446',
        localidad: 'Gualeguaychú',
      }),
      makeResult({
        error: false,
        certeza: 'Alta',
        e164: '+5493874175585',
        normalizado: '+5493874175585',
        indicativo: '387',
        localidad: 'Salta',
      }),
    ]
    const r = multiResult('raw', subs)
    expect(r.indicativo).toBe('3446 | 387')
    expect(r.localidad).toBe('Gualeguaychú | Salta')
  })

  test('con un valor repetido entre distintos, se repite para no correr las columnas', () => {
    const subs = [
      makeResult({
        error: false,
        certeza: 'Alta',
        e164: '+1',
        normalizado: '+1',
        tipo: 'celular',
      }),
      makeResult({
        error: false,
        certeza: 'Alta',
        e164: '+2',
        normalizado: '+2',
        tipo: 'fijo',
      }),
      makeResult({
        error: false,
        certeza: 'Alta',
        e164: '+3',
        normalizado: '+3',
        tipo: 'celular',
      }),
    ]
    expect(multiResult('raw', subs).tipo).toBe('celular | fijo | celular')
  })

  test('solo incluye campos de sub-resultados exitosos', () => {
    const subs = [
      makeResult({ error: false, certeza: 'Alta', provincia: 'Córdoba' }),
      makeResult({ error: true, provincia: 'Mendoza' }),
    ]
    // Mendoza no debe aparecer porque ese sub-resultado tiene error
    expect(multiResult('raw', subs).provincia).toBe('Córdoba')
  })

  test('con dos números Alta la certeza es Alta: que sean varios no la baja', () => {
    const subs = [
      makeResult({ error: false, certeza: 'Alta', e164: '+1' }),
      makeResult({ error: false, certeza: 'Alta', e164: '+2' }),
    ]
    expect(multiResult('raw', subs).certeza).toBe('Alta')
  })

  test('con un solo número válido queda la certeza de ese número', () => {
    const subs = [
      makeResult({ error: false, certeza: 'Media' }),
      makeResult({ error: true, certeza: '-' }),
    ]
    expect(multiResult('raw', subs).certeza).toBe('Media')
  })

  test('certeza es Baja si algún sub-resultado tiene Baja', () => {
    const subs = [
      makeResult({ error: false, certeza: 'Alta' }),
      makeResult({ error: false, certeza: 'Baja' }),
    ]
    expect(multiResult('raw', subs).certeza).toBe('Baja')
  })

  test('certeza es "-" cuando todos los sub-resultados fallaron', () => {
    const subs = [makeResult({ error: true }), makeResult({ error: true })]
    expect(multiResult('raw', subs).certeza).toBe('-')
  })

  test('avisa la cantidad de números', () => {
    const subs = [
      makeResult({ error: false, certeza: 'Alta' }),
      makeResult({ error: false, certeza: 'Alta' }),
    ]
    expect(multiResult('raw', subs).avisos).toEqual([{ codigo: 'varios', cantidad: 2 }])
  })

  test('cada parte conserva sus avisos, en orden', () => {
    const subs = [
      makeResult({ error: false, certeza: 'Alta', avisos: [{ codigo: 'muy-corto' }] }),
      makeResult({ error: false, certeza: 'Alta', avisos: [{ codigo: 'patron-repetido' }] }),
    ]
    const partes = multiResult('raw', subs).partes
    expect(partes?.map((p) => p.avisos)).toEqual([
      [{ codigo: 'muy-corto' }],
      [{ codigo: 'patron-repetido' }],
    ])
  })
})
