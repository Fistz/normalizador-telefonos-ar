import { avisos } from './avisos-para-pruebas.ts'
import { describe, test, expect } from 'vitest'
import { parsePhoneNumberFromString } from 'libphonenumber-js/min'
import { normalizePhone } from './normalize.ts'
import { clasificarExtranjero } from './extranjeros.ts'
import { tablaDePrueba } from './enacom-para-pruebas.ts'

// Contraste: el motor propio (numeración de ENACOM) frente a libphonenumber-js.
const { indLookup, indbloqData } = tablaDePrueba()

describe('extranjeros con libphonenumber-js', () => {
  test('ubica el país y dice si el número es válido', () => {
    expect(clasificarExtranjero('393514224747')).toEqual({
      pais: 'Italia',
      valido: true,
      tipo: 'celular',
    })
  })

  test('un número que no existe en su país figura como no válido', () => {
    expect(clasificarExtranjero('5215512345678')?.valido).toBe(false)
  })

  test('un código de país desconocido no tiene clasificación', () => {
    expect(clasificarExtranjero('9999')).toBeNull()
  })

  test('los avisos de un número extranjero traen lo que dice libphonenumber', () => {
    const r = normalizePhone('+39 351 422 4747', indLookup, indbloqData)
    expect(r.tipo).toBe('extranjero')
    expect(avisos(r)).toContainEqual({ codigo: 'libphonenumber', valido: true, tipo: 'celular' })
  })
})

describe('contraste con libphonenumber en números argentinos', () => {
  test('la mayoría de los celulares y fijos de la numeración coincide en validez', () => {
    const claves = Object.keys(indbloqData)
    const paso = Math.max(1, Math.floor(claves.length / 400))
    let total = 0
    let coinciden = 0
    const discrepancias: string[] = []
    for (let i = 0; i < claves.length && total < 400; i += paso) {
      const numero = claves[i] + '1234567'.slice(0, Math.max(0, 10 - claves[i].length))
      const propio = normalizePhone(numero, indLookup, indbloqData)
      if (propio.error) continue
      total++
      const lib = parsePhoneNumberFromString(`+${propio.e164.replace('+', '')}`)
      const libValido = !!lib?.isValid()
      if (libValido) coinciden++
      else if (discrepancias.length < 5) discrepancias.push(`${propio.e164} (${propio.tipo})`)
    }
    expect(total).toBeGreaterThan(100)
    // Se mide, no se exige 100 %: libphonenumber no conoce las asignaciones locales de ENACOM.
    expect(coinciden / total).toBeGreaterThan(0.95)
  })
})
