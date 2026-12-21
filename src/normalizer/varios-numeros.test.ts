import { avisos, codigos, internos } from './avisos-para-pruebas.ts'
import { describe, test, expect } from 'vitest'
import { normalizePhone } from './normalize.ts'
import { tablaDePrueba } from './enacom-para-pruebas.ts'

// Varios números en una celda.
// Se usa la copia de ENACOM de datos/: las reglas dependen de qué características y
// bloques existen de verdad.
const { indLookup, indbloqData: indbloq } = tablaDePrueba()

const normalize = (s: string) => normalizePhone(s, indLookup, indbloq)

describe('el 2º número hereda la característica del 1º', () => {
  test('un celular sin característica toma la del número anterior', () => {
    const r = normalize('03757 237474/15579456')
    expect(r.e164).toBe('+543757237474 | +5493757579456')
    expect(avisos(r)).toContainEqual({ codigo: 'heredada', caracteristica: '3757' })
  })

  test('un sufijo de 4 dígitos es otro número con los últimos 4 cambiados', () => {
    const r = normalize('011 4152-3292/3434')
    expect(r.e164).toBe('+541141523292 | +541141523434')
  })

  // ¿Y si los 4 dígitos son un año o un interno? Los internos se escriben con "int" o "interno";
  // un "/19xx" o "/20xx" puede ser otra línea ("4606-6686/2013"), así que también se lee como
  // otro número.
  test.each([
    ['0351 449-3579/2020', '+543514493579 | +543514492020'],
    ['011 2907-6686/1919', '+541129076686 | +541129071919'],
    ['011 2908-4212/2020', '+541129084212 | +541129082020'],
  ])('un sufijo con forma de año también es otro número: %s', (escrito, esperado) => {
    expect(normalize(escrito).e164).toBe(esperado)
  })

  test('un sufijo de 3 dígitos cambia los últimos 3', () => {
    expect(normalize('0351 449-3579/333').e164).toBe('+543514493579 | +543514493333')
  })

  test('con "int" o "interno" es un interno, no otro número', () => {
    for (const escrito of ['0351 449-3579 int 2026', '0351 449-3579 interno 2026']) {
      const r = normalize(escrito)
      expect(r.e164).toBe('+543514493579')
      expect(internos(r)).toContain('2026')
    }
  })

  // Un "/", "-" o "," antes de la palabra no separa otro número: el interno sigue siendo
  // del número anterior.
  test.each([
    '0351 449-3579 / int 2026',
    '0351 449-3579/int 2026',
    '0351 449-3579 / int. 2026',
    '0351 449-3579 / INT.2026',
    '0351 449-3579 / interno 2026',
    '0351 449-3579 / internos 2026',
    '0351 449-3579 / interno: 2026',
    '0351 449-3579 / (int 2026)',
    '0351 449-3579 - int 2026',
    '0351 449-3579, int 2026',
  ])('con un separador antes de "int" sigue siendo un interno: %s', (escrito) => {
    const r = normalize(escrito)
    expect(r.e164).toBe('+543514493579')
    expect(internos(r)).toContain('2026')
    expect(codigos(r)).not.toContain('sin-telefono')
    expect(r.original).toBe(escrito)
  })

  test('el interno tras "/" no se pierde cuando hay otro número antes', () => {
    const r = normalize('0351 449-3579 / 0351 401-8383 / int 2026')
    expect(r.e164).toBe('+543514493579 | +543514018383')
    expect(internos(r)).toContain('2026')
  })

  test('una palabra que empieza con "int" no es un interno', () => {
    const r = normalize('0351 449-3579 / intendencia 0351 401-8383')
    expect(r.e164).toBe('+543514493579 | +543514018383')
  })

  test('si no encaja con la característica del 1º, no se inventa AMBA y va a revisar', () => {
    const r = normalize('0351 4493579/49101212')
    expect(r.e164).toBe('+543514493579')
    expect(r.certeza).toBe('Media')
    expect(avisos(r)).toContainEqual({ codigo: 'no-encaja', caracteristica: '351' })
  })

  test('con un número que da error, la fila no queda con confianza Alta', () => {
    const r = normalize('03757 237474/abc 1234')
    expect(r.e164).toBe('+543757237474')
    expect(r.certeza).not.toBe('Alta')
  })

  test('los que ya andaban siguen igual', () => {
    expect(normalize('4594-1234 / 12').e164).toBe('+541145941234 | +541145941212')
    expect(normalize('011 4606-3345/23').e164).toBe('+541146063345 | +541146063323')
    expect(normalize('11 2909-6789 / 351 644-5678').e164).toBe('+5491129096789 | +5493516445678')
  })
})

describe('fijo y celular sin característica en la misma celda, separados por guion', () => {
  test.each(['4374242-155792222', '4981212-156611212'])(
    'ninguno de los dos trae característica: se separan y cada uno avisa que le falta (%s)',
    (escrito) => {
      const r = normalize(escrito)
      expect(r.error).toBe(true)
      expect(avisos(r)).toContainEqual({ codigo: 'varios', cantidad: 2 })
      expect(r.partes?.[0].avisos).toContainEqual({ codigo: 'falta-caracteristica' })
      expect(r.partes?.[1].avisos).toContainEqual({ codigo: 'falta-caracteristica' })
    },
  )

  test('con la característica adelante, se leen bien (no hace falta separar a mano)', () => {
    const r = normalize('0351 4043242-155752222')
    expect(r.error).toBe(false)
    expect(r.e164).toBe('+5493514043242 | +543515752222')
  })
})

describe('partir por guion o espacio', () => {
  test.each([
    ['0297 4094636-4094686', '+542974094636 | +542974094686'],
    ['280 4042424 - 4047171', '+542804042424 | +542804047171'],
    ['03757 15578858- 15639456', '+5493757578858 | +5493757639456'],
  ])('%s → %s', (entrada, esperado) => {
    const r = normalize(entrada)
    expect(r.error).toBe(false)
    expect(r.e164).toBe(esperado)
  })

  test('un guion dentro de un número válido no lo parte', () => {
    expect(normalize('0351 449-3579').e164).toBe('+543514493579')
    expect(normalize('011 4155-9876').e164).toBe('+541141559876')
  })
})

describe('etiquetas y separadores de texto', () => {
  test.each([
    ['4155-9876 | Guardia: 4155-9434', '+541141559876 | +541141559434'],
    ['011 5206-8686(SEDE)4592-3636(ESCUELA)', '+541152068686 | +541145923636'],
    ['011 4606-3345 AL 23', '+541146063345 | +541146063323'],
  ])('%s → %s', (entrada, esperado) => {
    const r = normalize(entrada)
    expect(r.error).toBe(false)
    expect(r.e164).toBe(esperado)
  })

  test('un rango largo exporta el primero y anota el rango', () => {
    const r = normalize('4595-4848 al 4649')
    expect(r.e164).toBe('+541145954848')
    expect(r.certeza).toBe('Media')
    expect(avisos(r)).toContainEqual({ codigo: 'rango', hasta: '4649' })
  })

  test('el interno no se toma como etiqueta', () => {
    const r = normalize('4155-9876 int: 23 | 4155-9434')
    expect(r.e164).toBe('+541141559876 | +541141559434')
    expect(internos(r)).toContain('23')
  })

  test('una etiqueta con un solo número no cambia nada', () => {
    expect(normalize('Tel: 4155-9876').e164).toBe('+541141559876')
  })
})
