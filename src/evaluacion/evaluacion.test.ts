import { readFileSync } from 'node:fs'
import { VIEJAS as VIEJAS_DEL_CODIGO } from '../normalizer/caracteristica-vieja'
import { VIEJAS as VIEJAS_DEL_BANCO } from './banco'
import { describe, expect, test } from 'vitest'
import { areasViejasEnCopia } from './banco'
import { cargarCopia } from './copia'
import { bloqueResultados, correrEvaluacion, textoInforme } from './informe'
import { ESTRATOS, POR_ESTRATO } from './muestra'

const informe = correrEvaluacion()
const doc = readFileSync('docs/prueba-de-calidad.md', 'utf8')

function categoria(id: string) {
  const c = informe.categorias.find((x) => x.id === id)
  if (!c) throw new Error(`Falta la categoría ${id}`)
  return c
}

describe('muestra de bloques', () => {
  test('cada estrato trae la cantidad pedida, con CABA/AMBA, interior de 3 y de 4, fijos y celulares', () => {
    for (const estrato of ESTRATOS) {
      expect(informe.muestra.filter((n) => n.estrato === estrato)).toHaveLength(POR_ESTRATO)
    }
    const areas = new Set(informe.muestra.map((n) => n.area))
    expect(areas.has('11')).toBe(true)
    expect([...areas].some((a) => a.length === 3)).toBe(true)
    expect([...areas].some((a) => a.length === 4)).toBe(true)
    expect(new Set(informe.muestra.map((n) => n.tipoBloque))).toEqual(new Set(['FIJO', 'CEL']))
  })

  test('la tabla de características viejas sigue estando en la copia', () => {
    expect(areasViejasEnCopia(cargarCopia())).toEqual([])
  })
})

describe('invariantes', () => {
  test('el conjunto cerrado conserva el E.164 y el tipo del bloque', () => {
    expect(informe.invariantes.fallos).toEqual([])
    expect(informe.invariantes.coinciden).toBe(informe.invariantes.comparaciones)
    expect(informe.invariantes.comparaciones).toBeGreaterThan(0)
  })

  test('el 15 pegado está en el conjunto cerrado', () => {
    const ids = informe.invariantes.certezaPorVariante.map((v) => v.variante)
    for (const id of ['15 pegado', '15 con guiones pegados', '15 con puntos pegados']) {
      expect(ids, id).toContain(id)
    }
  })
})

describe('la tabla de características viejas', () => {
  test('la del banco es igual a la del código', () => {
    expect(VIEJAS_DEL_BANCO).toEqual(VIEJAS_DEL_CODIGO)
  })
})

describe('seguridad y abstención', () => {
  test('ningún caso exporta un argentino geográfico fuera de un bloque', () => {
    expect(informe.violaciones).toBe(0)
    expect(informe.ok).toBe(true)
  })

  test('lo no asignado, la basura, lo corto, lo ambiguo y la notación con signo no se exportan', () => {
    for (const id of ['no-asignado', 'basura', 'ambiguo', 'cientifica', 'nacional-incompleto']) {
      const c = categoria(id)
      expect(c.abstencion?.n).toBe(c.casos)
      expect(c.abstencion?.ok).toBe(c.casos)
      expect(c.violaciones).toBe(0)
    }
  })

  test('un extranjero escrito con + o con 00 no sale como número argentino', () => {
    const c = categoria('extranjero')
    expect(c.lectura?.ok).toBe(c.lectura?.n)
    expect(c.tipo?.ok).toBe(c.tipo?.n)
  })
})

describe('documento', () => {
  test('los números del informe están copiados tal cual', () => {
    const bloque = bloqueResultados(informe)
    expect(doc).toContain(bloque)
    expect(textoInforme(informe)).toContain(bloque)
  })

  test('cita fechas válidas', () => {
    const fechas = [...doc.matchAll(/\b(\d{4}-\d{2}-\d{2})\b/g)].map((m) => m[1])
    expect(fechas.length).toBeGreaterThan(0)
    expect(fechas.every(esFechaValida)).toBe(true)
  })
})

function esFechaValida(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto)
  if (!partes) return false
  const anio = Number(partes[1])
  const mes = Number(partes[2])
  const dia = Number(partes[3])
  const fecha = new Date(Date.UTC(anio, mes - 1, dia))
  return (
    fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia
  )
}
