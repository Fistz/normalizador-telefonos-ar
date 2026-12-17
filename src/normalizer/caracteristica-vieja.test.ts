import { codigos } from './avisos-para-pruebas.ts'
import { describe, test, expect } from 'vitest'
import { normalizePhone } from './normalize.ts'
import { tablaDePrueba } from './enacom-para-pruebas.ts'

// Cada esperado está en el JSON real de ENACOM (el bloque existe y la característica
// es la nueva). Si el padrón cambia y uno deja de existir, el test tiene que cambiar
// de número, no de regla.
const { indLookup, indbloqData: indbloq } = tablaDePrueba()

const normalize = (s: string) => normalizePhone(s, indLookup, indbloq)

describe('característica vieja (Res. 25/2011)', () => {
  test('un fijo de 6 dígitos gana el 4 y la característica nueva', () => {
    const r = normalize('02627 071818')
    expect(r.e164).toBe('+542604071818')
    expect(r.tipo).toBe('fijo')
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('caracteristica-vieja')
    expect(codigos(r)).toContain('caracteristica-vieja')
  })

  test('en un celular el 4 va después del 15', () => {
    const r = normalize('03833 15099345')
    expect(r.e164).toBe('+5493834099345')
    expect(r.tipo).toBe('celular')
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('caracteristica-vieja')
  })

  test('02627 15-71-3939 queda 0260 15-471-3939', () => {
    const r = normalize('02627 15-71-3939')
    expect(r.e164).toBe('+5492604713939')
    expect(r.tipo).toBe('celular')
    expect(r.certeza).toBe('Media')
  })

  test('03488 10-1212 no se exporta como si la característica siguiera siendo 3488', () => {
    const r = normalize('03488 10-1212')
    expect(r.e164).toBe('+543484101212')
    expect(r.e164).not.toBe('+543488101212')
    expect(r.certeza).toBe('Media')
  })

  test('03488 09-9595 sale con el 4 adelante, no con el bloque que encaja de casualidad', () => {
    const r = normalize('03488 09-9595')
    expect(r.e164).toBe('+543484099595')
    expect(r.e164).not.toBe('+543488099595')
    expect(r.certeza).toBe('Media')
  })

  test('Bell Ville solo cambia la característica, sin agregar el 4', () => {
    const r = normalize('03534 503202')
    expect(r.e164).toBe('+543537503202')
    expect(r.indicativo).toBe('3537')
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('caracteristica-vieja')
  })

  test('Bell Ville ya escrito con la característica nueva no gana un 4', () => {
    const r = normalize('03537 503202')
    expect(r.e164).toBe('+543537503202')
    expect(r.certeza).toBe('Alta')
    expect(codigos(r)).not.toContain('caracteristica-vieja')
  })

  test('si el abonado ya tiene 7 dígitos, no se le pone otro 4', () => {
    const r = normalize('02627 4071818')
    expect(r.e164).toBe('+542604071818')
    expect(r.certeza).toBe('Media')
  })

  test('la característica nueva con 6 dígitos que no caen en un bloque lleva el 4', () => {
    const r = normalize('0230 13-6565')
    expect(r.e164).toBe('+542304136565')
    expect(r.tipo).toBe('fijo')
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('caracteristica-vieja')
  })

  test('la misma migración, con 15, también lleva el 4 después del 15', () => {
    const r = normalize('0230 15 13-6565')
    expect(r.e164).toBe('+542304136565')
    expect(r.tipo).toBe('fijo')
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('caracteristica-vieja')
  })

  test('la característica vieja de 4 dígitos sigue migrando aunque la nueva choque con un bloque', () => {
    // 0336 45-4123 ya es el principio del bloque 336454: no se reescribe.
    // Escrita con la característica vieja 3461, sí: es la migración de la Res. 25/2011.
    const cortado = normalize('0336 45-4123')
    expect(cortado.e164).toBe('')
    expect(cortado.error).toBe(true)
    expect(codigos(cortado)).not.toContain('caracteristica-vieja')
    expect(cortado.sugerencia).toBeUndefined()

    const r = normalize('03461 71-6868')
    expect(r.e164).toBe('+543364716868')
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('caracteristica-vieja')
  })

  test('un número de ahora al que le falta el último dígito no se reescribe con un 4', () => {
    const r = normalize('0230 400123')
    expect(r.e164).toBe('')
    expect(r.error).toBe(true)
    expect(r.e164).not.toBe('+542304144141')
    expect(codigos(r)).not.toContain('caracteristica-vieja')
    expect(r.sugerencia).toBeUndefined()
  })

  test('lo mismo con 15: el abonado corto que ya cae en un bloque no gana un 4', () => {
    const r = normalize('0230 15 400123')
    expect(r.e164).toBe('')
    expect(r.error).toBe(true)
    expect(codigos(r)).not.toContain('caracteristica-vieja')
  })

  test('el 4 pegado a la característica, con un 15, pasa después del 15', () => {
    const r = normalize('3704 15130505')
    expect(r.e164).toBe('+5493704130505')
    expect(r.tipo).toBe('celular')
    expect(r.certeza).toBe('Media')
  })

  test('en una celda con dos números, el segundo hereda la característica ya corregida y el 4', () => {
    const r = normalize('3624 194818 / 194828')
    expect(r.e164).toBe('+543624194818 | +543624194828')
    expect(codigos(r)).toContain('caracteristica-vieja')
  })

  test('un número que ya está en la característica nueva no se toca', () => {
    const r = normalize('0260 407-1818')
    expect(r.e164).toBe('+542604071818')
    expect(r.certeza).toBe('Alta')
    expect(codigos(r)).not.toContain('caracteristica-vieja')
  })

  test('362 4194818 ya tiene los 7 dígitos: no es una característica vieja', () => {
    const r = normalize('0362 419-4818')
    expect(r.e164).toBe('+543624194818')
    expect(r.certeza).toBe('Alta')
    expect(codigos(r)).not.toContain('caracteristica-vieja')
  })
})
