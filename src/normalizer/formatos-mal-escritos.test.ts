import { avisos, codigos, internos } from './avisos-para-pruebas.ts'
import { describe, test, expect } from 'vitest'
import { normalizePhone } from './normalize.ts'
import { tablaDePrueba } from './enacom-para-pruebas.ts'

// Formatos mal escritos.
// Se usa la copia de ENACOM de datos/: las reglas dependen de qué características y
// bloques existen de verdad.
const { indLookup, indbloqData: indbloq } = tablaDePrueba()

const normalize = (s: string) => normalizePhone(s, indLookup, indbloq)

describe('característica repetida', () => {
  test.each([
    ['03865 03865-885123', '+543865885123'],
    ['0343 0343-4012111', '+5493434012111'],
    ['011 1153921234', '+5491153921234'],
    ['3777 3777261234', '+5493777261234'],
  ])('%s → %s', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.error).toBe(false)
    expect(r.e164).toBe(e164)
    expect(r.original).toBe(entrada)
  })

  test('es Alta cuando el bloque de ENACOM lo confirma', () => {
    expect(normalize('3777 3777261234').certeza).toBe('Alta')
  })

  test('una característica que se repite en un número válido no se toca', () => {
    const r = normalize('0351 4002345')
    expect(r.e164).toBe('+5493514002345')
    expect(codigos(r)).not.toContain('repetida')
  })
})

describe('característica con un dígito de más', () => {
  test.each([
    ['3804 4001234', '+543804001234'],
    ['02634 4001234', '+542634001234'],
    ['3704 4121234', '+543704121234'],
    ['03364 470-1234', '+543364701234'],
  ])('%s → %s, con confianza Media', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.error).toBe(false)
    expect(r.e164).toBe(e164)
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('digito-de-mas')
  })

  test('una característica de 4 que existe no se toca', () => {
    const r = normalize('3754 449345')
    expect(r.e164).toBe('+5493754449345')
    expect(codigos(r)).not.toContain('digito-de-mas')
  })

  test('si el dígito sobrante no es el primero del número, sigue siendo error', () => {
    expect(normalize('3804 5431234').error).toBe(true)
  })
})

describe('número y característica invertidos', () => {
  test.each([
    ['4151234 0383', '+543834151234'],
    ['281234 3865', '+543865281234'],
    ['3061234 381', '+543813061234'],
  ])('%s → %s, con confianza Media', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.error).toBe(false)
    expect(r.e164).toBe(e164)
    expect(r.certeza).toBe('Media')
    expect(r.tipo).not.toMatch(/extranjero/i)
    expect(codigos(r)).toContain('invertidos')
  })
})

describe('0800 y 0810 con característica adelante', () => {
  test.each([
    ['011 0810-3571-234', '+548103571234'],
    ['011 08003571234', '+548003571234'],
    ['0351 0800-357-1234', '+548003571234'],
  ])('%s → %s', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.error).toBe(false)
    expect(r.e164).toBe(e164)
  })

  test('el interno sigue saliendo aparte', () => {
    const r = normalize('011 0810-357-1234 INT 7774')
    expect(r.e164).toBe('+548103571234')
    expect(internos(r)).toContain('7774')
  })
})

describe('sin + ni 00, un número que arranca con 4 no se sugiere como extranjero', () => {
  test.each(['44229781234', '4712345678', '4171234567'])('%s', (entrada) => {
    const r = normalize(entrada)
    expect(r.tipo).not.toMatch(/extranjero/i)
    expect(codigos(r)).not.toContain('posible-extranjero')
    expect(codigos(r)).not.toContain('probable-extranjero')
  })

  test('con + sigue siendo extranjero', () => {
    expect(normalize('+44 20 7946 0000').tipo).toMatch(/extranjero/i)
  })

  test('con 00 sigue siendo extranjero', () => {
    expect(normalize('0044 20 7946 0000').tipo).toMatch(/extranjero/i)
  })
})

describe('lo que hoy sale bien sigue igual', () => {
  test.each([
    ['0 15-3716-7676', '+5491137167676'],
    ['0299 4263535 INT 1166', '+542994263535'],
    ['0351 4002345', '+5493514002345'],
    ['3754 449345', '+5493754449345'],
    ['1 0810-357-1234', '+548103571234'],
  ])('%s → %s', (entrada, e164) => {
    expect(normalize(entrada).e164).toBe(e164)
  })
})

describe('0600 y 0610', () => {
  test.each([
    ['0600 357 1234', '+546003571234', '0600'],
    ['0600-357-1234', '+546003571234', '0600'],
    ['0610-357-1234', '+546103571234', '0610'],
    ['+54 610 357 1234', '+546103571234', '0610'],
  ])('%s → %s', (entrada, e164, tipo) => {
    const r = normalize(entrada)
    expect(r.error).toBe(false)
    expect(r.e164).toBe(e164)
    expect(r.tipo).toBe(tipo)
    expect(r.localidad).toBe('Nacional')
  })

  test('no se presentan como gratuitos', () => {
    expect(avisos(normalize('0600 357 1234'))).not.toContainEqual({
      codigo: 'numero-nacional',
      prefijo: '0800',
    })
    expect(avisos(normalize('0610-357-1234'))).not.toContainEqual({
      codigo: 'numero-nacional',
      prefijo: '0800',
    })
  })

  test('con la característica adelante', () => {
    const r = normalize('011 0610-357-1234')
    expect(r.error).toBe(false)
    expect(r.e164).toBe('+546103571234')
  })
})

describe('8 dígitos de AMBA con el 011 atrás', () => {
  test.each([
    ['29013579 011', '+541129013579'],
    ['2901-3579 011', '+541129013579'],
    ['2901 3579 (011)', '+541129013579'],
  ])('%s → %s', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.error).toBe(false)
    expect(r.e164).toBe(e164)
    expect(r.indicativo).toBe('11')
    expect(r.original).toBe(entrada)
    expect(codigos(r)).toContain('invertidos')
  })

  test('el interno sigue saliendo aparte', () => {
    const r = normalize('29013579 011 INT 12')
    expect(r.e164).toBe('+541129013579')
    expect(internos(r)).toContain('12')
  })

  test('sin el 0 ya salía bien: no se lee tal cual y lo rescata la regla de invertidos', () => {
    expect(normalize('29013579 11').e164).toBe('+541129013579')
  })
})

describe('número con la característica atrás que se leía como otro número', () => {
  test.each([
    ['9113579 0351', '+5493519113579'],
    ['2610357 0261', '+5492612610357'],
    ['244035 02320', '+542320244035'],
    // El número partido con un guion, un punto o un espacio: antes salía como de Australia.
    ['644-3579 0351', '+5493516443579'],
    ['644.3579 0351', '+5493516443579'],
    ['644 3579 (0351)', '+5493516443579'],
  ])('%s → %s, con confianza Media', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.error).toBe(false)
    expect(r.e164).toBe(e164)
    expect(r.original).toBe(entrada)
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('invertidos')
  })

  test('el interno sigue saliendo aparte', () => {
    const r = normalize('9113579 0351 INT 12')
    expect(r.e164).toBe('+5493519113579')
    expect(internos(r)).toContain('12')
  })

  test.each([
    // Tres grupos: el último es parte del número, no una característica.
    ['011 4155 1373', '+541141551373'],
    // La característica va adelante: es un número bien escrito.
    ['0351 9113579', '+5493519113579'],
  ])('un número bien escrito no se da vuelta: %s → %s', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.e164).toBe(e164)
    expect(codigos(r)).not.toContain('invertidos')
  })
})

describe('0810 de cargo compartido', () => {
  test('el 0810 no se presenta como gratuito', () => {
    const r = normalize('0810-357-1234')
    expect(r.e164).toBe('+548103571234')
    expect(avisos(r)).not.toContainEqual({ codigo: 'numero-nacional', prefijo: '0800' })
    expect(avisos(r)).toContainEqual({ codigo: 'numero-nacional', prefijo: '0810' })
  })

  test('el 0800 sigue siendo gratuito', () => {
    expect(avisos(normalize('0800-357-1234'))).toContainEqual({
      codigo: 'numero-nacional',
      prefijo: '0800',
    })
  })
})

// Un número con una característica que no existe en Argentina puede ser de cualquier país.
describe('la característica adelante no es argentina', () => {
  test.each([
    '55 0912 3579',
    '21 0912-3579',
    '(61) 0912 3579',
    // Aunque los últimos cuatro sean una característica argentina.
    '55 0912 2291',
    '21 0912 2291',
    '(61) 0912 2291',
    '555 091 2291',
  ])('%s no arma ningún número', (entrada) => {
    const r = normalize(entrada)
    expect(r.error).toBe(true)
    expect(r.e164).toBe('')
    expect(codigos(r)).toEqual(['indicativo-no-reconocido'])
  })

  test('agrupado de otra forma, la característica escrita atrás se sigue rescatando', () => {
    const r = normalize('55-0912 2291')
    expect(r.e164).toBe('+5492291550912')
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('invertidos')
  })
})

describe('sin + ni 00, un número extranjero se arma solo si puede existir', () => {
  test.each(['5509123579', '3309123579', '5309123579'])(
    '%s: con 10 dígitos no se toman los primeros como código de país',
    (entrada) => {
      const r = normalize(entrada)
      expect(r.tipo).not.toBe('probable-extranjero')
      expect(codigos(r)).not.toContain('probable-extranjero')
    },
  )

  test('con 11 dígitos y válido para su país, se arma', () => {
    const r = normalize('59899123456')
    expect(r.tipo).toBe('probable-extranjero')
    expect(r.e164).toBe('+59899123456')
  })

  test('con 11 dígitos pero imposible en ese país, no', () => {
    const r = normalize('59800123456')
    expect(r.error).toBe(true)
    expect(r.e164).toBe('')
  })
})

describe('un texto con dígitos después del número', () => {
  test.each([
    ['0351 15-911-1234 (llamar después de las 18)', '(llamar después de las 18)'],
    ['0351 911-1234 de 9 a 18', 'de 9 a 18'],
    ['Cel: 0351 15 911-1234 piso 3 dto 12', 'piso 3 dto 12'],
  ])('%s', (entrada, texto) => {
    const r = normalize(entrada)
    expect(r.e164).toBe('+5493519111234')
    expect(r.original).toBe(entrada)
    expect(r.certeza).toBe('Media')
    expect(avisos(r)).toContainEqual({ codigo: 'texto-aparte', texto })
  })

  test('si lo que sigue puede ser otro teléfono, no se descarta', () => {
    const r = normalize('0351 911-1234 casa 912-3579')
    expect(codigos(r)).not.toContain('texto-aparte')
  })
})

// Números de bloques que ENACOM no asignó.
describe('sin + o con el + mal puesto', () => {
  test.each(['55 11 3123 4567', '55 11 91234 5678'])(
    '%s es válido en otro país: no se arma como argentino',
    (entrada) => {
      const r = normalize(entrada)
      expect(r.tipo).toBe('probable-extranjero')
      expect(r.e164).toBe('+' + entrada.replace(/\D/g, ''))
    },
  )
})

describe('con + y sin el 54', () => {
  test('si no existe afuera y es argentino, avisa cuál sin cambiar lo escrito', () => {
    const r = normalize('+351 9113579')
    expect(r.e164).toBe('+3519113579')
    expect(avisos(r)).toContainEqual({ codigo: 'otra-lectura', numero: '+5493519113579' })
  })

  test('un número válido en su país no lleva el aviso', () => {
    expect(codigos(normalize('+598 99 123 456'))).not.toContain('otra-lectura')
  })
})
