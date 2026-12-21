import { codigos } from './avisos-para-pruebas.ts'
import { describe, test, expect } from 'vitest'
import { normalizePhone } from './normalize.ts'
import { tablaDePrueba } from './enacom-para-pruebas.ts'

// Escrituras con la característica pegada al número.
// Se usa la copia de ENACOM de datos/: las reglas dependen de qué características y
// bloques existen de verdad.
const { indLookup, indbloqData } = tablaDePrueba()
const leer = (crudo: string) => normalizePhone(crudo, indLookup, indbloqData)

describe('doble 0 pegado a la característica', () => {
  test.each([
    ['0011 53971010', '+5491153971010', 'celular'],
    ['0011-4606-8565', '+541146068565', 'fijo'],
  ])('%s se lee sin el 0 de más', (crudo, e164, tipo) => {
    const r = leer(crudo)
    expect(r.e164).toBe(e164)
    expect(r.tipo).toBe(tipo)
    expect(codigos(r)).toContain('doble-cero')
  })

  test('igual que con un espacio', () => {
    expect(leer('0011 53971010').e164).toBe(leer('00 11 53971010').e164)
  })

  test('si el extranjero también puede ser argentino con un 0 de más, lo avisa', () => {
    const r = leer('003813060000')
    expect(r.tipo).toBe('extranjero')
    expect(r.avisos).toContainEqual({ codigo: 'otra-lectura', numero: '+543813060000' })
  })

  test('un número del exterior válido con 00 sigue siendo extranjero', () => {
    const r = leer('0034 612 345 678')
    expect(r.tipo).toBe('extranjero')
    expect(r.e164).toBe('+34612345678')
  })
})

describe('característica vieja pegada al abonado (Res. 25/2011)', () => {
  test.each([
    ['03783191404', '+543794191404'],
    ['02293700484', '+5492494700484'],
    ['0262715713939', '+5492604713939'],
  ])('%s se actualiza como si estuviera escrita aparte', (crudo, e164) => {
    const r = leer(crudo)
    expect(r.e164).toBe(e164)
    expect(codigos(r)).toContain('caracteristica-vieja')
    expect(r.certeza).toBe('Media')
    expect(r.original).toBe(crudo)
  })

  test('si los dígitos juntos son un número vigente, gana ese', () => {
    // 3875 (Tartagal, hoy 3873) también es un celular vigente de la 387 (Salta).
    const r = leer('03875307000')
    expect(r.e164).toBe('+5493875307000')
    expect(codigos(r)).not.toContain('caracteristica-vieja')
  })

  test('y avisa la otra lectura, sin certeza Alta', () => {
    // 3534 (Bell Ville, hoy 3537) pegado también es un celular de la 353.
    const r = leer('03534370000')
    expect(r.e164).toBe('+5493534370000')
    expect(r.certeza).toBe('Media')
    expect(r.avisos).toContainEqual({ codigo: 'otra-lectura', numero: '+543537370000' })
  })

  test('con un separador no hay dos lecturas', () => {
    expect(codigos(leer('0353 4370000'))).not.toContain('otra-lectura')
  })
})

describe('notación científica sin signo', () => {
  test.each(['1.234567E10', '1,234567E10', '3.51456789e9'])('%s avisa que es de Excel', (crudo) => {
    const r = leer(crudo)
    expect(r.error).toBe(true)
    expect(r.e164).toBe('')
    expect(codigos(r)).toContain('notacion-cientifica')
  })

  test('texto con una E en el medio no es notación científica', () => {
    expect(codigos(leer('Depto 3E 4606-8565'))).not.toContain('notacion-cientifica')
  })
})

describe('extranjero sin + que choca con una característica argentina', () => {
  // Se probó no sacar el 0 cuando la cadena empieza con el código de otro país, y dejaba sin
  // exportar decenas de miles de números argentinos (el 1 de EE.UU. choca con el 11, el 34 de
  // España con la 341 y la 342). Queda así a propósito: ver docs/prueba-de-calidad.md.
  test('un celular válido de España sin + queda como probable extranjero', () => {
    const r = leer('34612345678')
    expect(r.e164).toBe('+34612345678')
    expect(r.tipo).toMatch(/extranjero/i)
  })

  test('una cadena que España no puede tener se lee como argentina', () => {
    expect(leer('34206010202').e164).toBe('+5493426010202')
  })
})
