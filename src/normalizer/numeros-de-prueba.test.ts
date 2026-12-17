import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { BLOQUES_DE_PRUEBA, copiaDelRepo, tablaDePrueba } from './enacom-para-pruebas.ts'
import { colasDeRelleno, esColaDeRelleno, numerosQueNoSonDeRelleno } from './numeros-de-prueba.ts'

const { indLookup, indbloqData } = copiaDelRepo()
const paraLeer = tablaDePrueba().indbloqData
const revisar = (texto: string) => numerosQueNoSonDeRelleno(texto, indLookup, paraLeer, indbloqData)

function archivos(carpeta: string): string[] {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((e) => {
    const ruta = join(carpeta, e.name)
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : archivos(ruta)
    return /\.(ts|mjs|py|md|yml)$/.test(e.name) ? [ruta] : []
  })
}

describe('los números escritos en el repo no pueden ser de nadie', () => {
  test('ningún archivo trae un teléfono que pueda ser de una persona o de una empresa', () => {
    const rutas = [
      ...['src', 'scripts', 'docs', 'ejemplos', '.github'].flatMap((c) => archivos(c)),
      'README.md',
      'CHANGELOG.md',
      'CONTRIBUTING.md',
      'CODE_OF_CONDUCT.md',
      'SECURITY.md',
    ]
    const faltas = rutas.flatMap((ruta) =>
      revisar(readFileSync(ruta, 'utf8')).map(
        (f) => `${ruta}:${f.linea} «${f.numero}» ${f.motivo}`,
      ),
    )
    expect(faltas).toEqual([])
  })

  // Armados con partes sueltas para que este archivo no tenga ningún número completo en un
  // bloque asignado.
  test('rechaza un número en un bloque que ENACOM asignó, aunque termine en relleno', () => {
    const conCola = ['0351', '422', '1809'].join(' ')
    expect(revisar(conCola)).toHaveLength(1)
    expect(revisar(`ver ${conCola}`)[0].motivo).toMatch(/bloque 351422/)
    expect(revisar(['011', '4729', '1234'].join(' '))).toHaveLength(1)
    expect(revisar(['+54 9 11', '4729', '0000'].join(' '))).toHaveLength(1)
    expect(revisar(['0351', '4221809'].join(''))).toHaveLength(1)
  })

  test('acepta un número en un bloque que ENACOM no asignó', () => {
    expect(revisar('0351 449-1809')).toEqual([])
    expect(revisar('011 2906-1234')).toEqual([])
  })

  test('los bloques de prueba siguen libres en la copia de ENACOM', () => {
    // Si una copia nueva asigna alguno, hay que cambiarlo por otro libre en las pruebas.
    const asignados = Object.keys(BLOQUES_DE_PRUEBA).filter((b) =>
      Object.keys(indbloqData).some((k) => k.startsWith(b) || b.startsWith(k)),
    )
    expect(asignados).toEqual([])
  })

  test('las colas de relleno son pocas y reconocibles', () => {
    expect(esColaDeRelleno('1234')).toBe(true)
    expect(esColaDeRelleno('0505')).toBe(true)
    expect(esColaDeRelleno('1809')).toBe(false)
    expect(colasDeRelleno(4).length).toBeLessThan(200)
  })
})
