/**
 * Prueba con texto al azar (en inglés, "fuzzing"): miles de celdas armadas con dígitos,
 * separadores, letras y caracteres raros. No controla qué sale, sino dos promesas que valen
 * para cualquier entrada:
 *
 * - normalizePhone nunca lanza una excepción: una celda rara da un error en el resultado, no
 *   corta el proceso de toda la lista;
 * - es determinístico: la misma celda da el mismo resultado sola, repetida y dentro de una lista.
 *
 * Usa una semilla fija, así que si una celda falla, falla igual en cualquier máquina.
 */
import { describe, expect, test } from 'vitest'
import { mulberry32 } from '../evaluacion/azar.ts'
import { normalizeList } from './batch.ts'
import { copiaDelRepo } from './enacom-para-pruebas.ts'
import { normalizePhone } from './normalize.ts'

const { indLookup, indbloqData } = copiaDelRepo()

const PIEZAS = [
  ...'0123456789'.split(''),
  ...'0123456789'.split(''),
  ...' -./()+*#,;|'.split(''),
  '15',
  '9',
  '0',
  '00',
  '54',
  '+54',
  '0800',
  'int',
  'ext.',
  'interno',
  'CX',
  'al',
  'y',
  's/n',
  'E+',
  ',5',
  '\t',
  '\n',
  '\u00a0',
  '\u200b',
  '\ufeff',
  '\u2013',
  '\uff11',
  '\u0663',
  '😀',
  'ñ',
  'a',
  'Z',
]

function celdas(cantidad: number, semilla: number): string[] {
  const azar = mulberry32(semilla)
  return Array.from({ length: cantidad }, () => {
    const largo = 1 + Math.floor(azar() * 24)
    let s = ''
    for (let i = 0; i < largo; i++) s += PIEZAS[Math.floor(azar() * PIEZAS.length)]
    return s
  })
}

describe('texto al azar', () => {
  const entradas = celdas(20_000, 0xf022)

  test('ninguna celda hace lanzar una excepción', () => {
    const fallan: string[] = []
    for (const e of entradas) {
      try {
        normalizePhone(e, indLookup, indbloqData)
      } catch {
        fallan.push(JSON.stringify(e))
      }
    }
    expect(fallan).toEqual([])
  })

  test('la misma celda da lo mismo sola, repetida, al revés y dentro de una lista', () => {
    const muestra = entradas.slice(0, 2_000)
    const solas = muestra.map((e) => normalizePhone(e, indLookup, indbloqData))
    const otraVez = muestra.map((e) => normalizePhone(e, indLookup, indbloqData))
    const alReves = [...muestra]
      .reverse()
      .map((e) => normalizePhone(e, indLookup, indbloqData))
      .reverse()
    expect(otraVez).toEqual(solas)
    expect(alReves).toEqual(solas)
    expect(normalizeList(muestra, indLookup, indbloqData)).toEqual(solas)
  })

  test('valores que no son texto tampoco la hacen fallar', () => {
    for (const v of [null, undefined, 0, 351, NaN, {}, [], true]) {
      expect(() => normalizePhone(v as unknown as string, indLookup, indbloqData)).not.toThrow()
    }
  })
})
