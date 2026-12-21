import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, test, expect } from 'vitest'

// Estos tests leen el JSON que se publica en datos/.
const data = JSON.parse(readFileSync('datos/enacom_lookup.json', 'utf8')) as {
  ind: Record<string, { loc: string; prov: string }>
  ib: Record<string, { l: string; i: string; p?: string }>
  meta: {
    numeracion: { fuente: string; copia: string }
    provincias: { fuente: string }
    lugares: { licencia: string }
  }
}

const localidades = [
  ...new Set([
    ...Object.values(data.ind).map((v) => v.loc),
    ...Object.values(data.ib).map((v) => v.l),
  ]),
]
const provincias = new Set(Object.values(data.ind).map((v) => v.prov))

describe('provincias y origen del dataset', () => {
  const oficial = JSON.parse(readFileSync('datos/indicativos-enacom.json', 'utf8')) as {
    sha256: string
    indicativos: Record<string, [string, string]>
  }
  const comparable = (p: string) =>
    p
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace('BUENOS AIRES (AMBA)', 'AMBA')

  test('la copia de la tabla oficial no se tocó desde que se verificó contra la página', () => {
    const huella = createHash('sha256').update(JSON.stringify(oficial.indicativos)).digest('hex')
    expect(huella).toBe(oficial.sha256)
  })

  test('la tabla oficial tiene las mismas características que los datos', () => {
    expect(Object.keys(oficial.indicativos).sort()).toEqual(Object.keys(data.ind).sort())
  })

  test('ninguna característica queda sin provincia', () => {
    expect(Object.entries(data.ind).filter(([, v]) => !v.prov)).toEqual([])
  })

  test('cada provincia coincide con la tabla oficial', () => {
    const distintas = Object.entries(oficial.indicativos).filter(
      ([i, [, p]]) => comparable(data.ind[i].prov) !== comparable(p),
    )
    expect(distintas).toEqual([])
  })

  test('cada característica se llama como su área local oficial', () => {
    expect(data.ind['2925'].loc).toBe('Villa Iris')
    expect(data.ind['2226'].loc).toBe('Cañuelas')
    expect(Object.values(data.ind).filter((v) => v.loc.includes('?'))).toEqual([])
  })

  test.each([
    ['383', 'Catamarca'],
    ['2477', 'Buenos Aires'],
    ['297', 'Chubut'],
    ['3756', 'Corrientes'],
  ])('la característica %s es de %s', (indicativo, provincia) => {
    expect(data.ind[indicativo].prov).toBe(provincia)
  })

  test('un pueblo en otra provincia que su característica guarda la suya', () => {
    const bernasconi = Object.values(data.ib).filter((b) => b.i === '2925' && b.l === 'Bernasconi')
    expect(bernasconi.length).toBeGreaterThan(0)
    expect(bernasconi.every((b) => b.p === 'La Pampa')).toBe(true)
    expect(
      Object.values(data.ib)
        .filter((b) => b.i === '297' && b.l === 'Caleta Olivia')
        .every((b) => b.p === 'Santa Cruz'),
    ).toBe(true)
  })

  test('un pueblo de la misma provincia que su característica no repite el dato', () => {
    expect(Object.values(data.ib).filter((b) => b.p && b.p === data.ind[b.i].prov)).toEqual([])
    expect(
      Object.values(data.ib)
        .filter((b) => b.i === '2925' && b.l === 'Villa Iris')
        .every((b) => !b.p),
    ).toBe(true)
  })

  test('registra de dónde y de cuándo son los datos', () => {
    expect(data.meta.numeracion.fuente).toContain('enacom.gob.ar')
    expect(data.meta.numeracion.copia).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(data.meta.provincias.fuente).toContain('enacom.gob.ar')
    expect(data.meta.lugares.licencia).toBe('CC BY 4.0')
  })
})

describe('nombres de lugares en el dataset', () => {
  test('no quedan nombres enteros en mayúsculas, salvo AMBA', () => {
    const enMayusculas = localidades.filter(
      (n) => n !== 'AMBA' && n.length > 3 && n === n.toUpperCase(),
    )
    expect(enMayusculas).toEqual([])
  })

  test('un mismo lugar se escribe de una sola forma', () => {
    const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
    const grafias = new Map<string, Set<string>>()
    for (const n of localidades) {
      const k = sinTildes(n)
      if (!grafias.has(k)) grafias.set(k, new Set())
      grafias.get(k)!.add(n)
    }
    expect([...grafias.values()].filter((g) => g.size > 1).map((g) => [...g])).toEqual([])
  })

  test('no quedan aclaraciones de ENACOM en el nombre', () => {
    expect(localidades.filter((n) => n.includes('(PROV'))).toEqual([])
  })

  test('las provincias son las 23 y CABA, con tildes', () => {
    expect(
      [...provincias].filter((p) => /Cordoba|Neuquen|Tucuman|Entre Rios|Rio Negro/.test(p)),
    ).toEqual([])
    expect(provincias.has('Córdoba')).toBe(true)
    expect(provincias.has('Entre Ríos')).toBe(true)
    expect(provincias.has('Buenos Aires (AMBA)')).toBe(true)
  })

  test.each([
    ['351422', 'Córdoba'],
    ['341655', 'Rosario'],
    ['114433', 'AMBA'],
    ['299412', 'Neuquén'],
  ])('el bloque %s es %s', (bloque, nombre) => {
    expect(data.ib[bloque].l).toBe(nombre)
  })

  test('recupera tildes de nombres largos oficiales', () => {
    expect(localidades).toContain('San Miguel de Tucumán')
    expect(localidades).toContain('Bahía Blanca')
    expect(localidades).toContain('Orán')
  })

  test('completa la provincia que ENACOM dejaba vacía', () => {
    expect(data.ind['3435'].prov).toBe('Entre Ríos')
    expect(data.ind['3435'].loc).toBe('Nogoyá')
  })
})
