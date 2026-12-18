/**
 * Lo que dicen los documentos del repo, comparado con lo que hay de verdad. Si alguien cambia el
 * código y se olvida del documento (o al revés), esta prueba falla y dice qué quedó desparejo.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { describe, expect, test } from 'vitest'

const RAIZ = resolve(import.meta.dirname, '..')
const leer = (ruta: string) => readFileSync(join(RAIZ, ruta), 'utf8')

/** Los .md del repo, sin node_modules ni dist. */
function documentos(carpeta = ''): string[] {
  return readdirSync(join(RAIZ, carpeta), { withFileTypes: true }).flatMap((e) => {
    const ruta = join(carpeta, e.name)
    if (e.isDirectory())
      return ['node_modules', 'dist', '.git'].includes(e.name) ? [] : documentos(ruta)
    return e.name.endsWith('.md') ? [ruta] : []
  })
}

/** Lo que está entre comillas simples en un pedazo de código: '...'. */
const entreComillas = (texto: string) => [...texto.matchAll(/'([^']*)'/g)].map((m) => m[1])

describe('docs/api.md describe la API que existe', () => {
  const api = leer('docs/api.md')
  const nombrado = (x: string) => api.includes('`' + x + '`')

  test('cada código de aviso está explicado', () => {
    const avisos = leer('src/normalizer/avisos.ts')
    const simples = entreComillas(
      avisos.slice(avisos.indexOf('type Simple'), avisos.indexOf('export type Aviso')),
    )
    const conDatos = [...avisos.matchAll(/codigo: '([a-z0-9-]+)'/g)].map((m) => m[1])
    const codigos = [...new Set([...simples, ...conDatos])]
    expect(codigos.length).toBeGreaterThan(40)
    expect(codigos.filter((c) => !nombrado(c))).toEqual([])
  })

  test('cada tipo está explicado', () => {
    const tipos = leer('src/normalizer/types.ts')
    const union = tipos.slice(
      tipos.indexOf('export type Tipo'),
      tipos.indexOf('export interface NormalizeResult'),
    )
    const codigos = entreComillas(union).filter(Boolean)
    expect(codigos).toContain('celular')
    expect(codigos.filter((c) => !nombrado(c))).toEqual([])
  })

  test('cada campo del resultado está explicado', () => {
    const tipos = leer('src/normalizer/types.ts')
    const cuerpo = tipos.slice(tipos.indexOf('export interface NormalizeResult'))
    const campos = [...cuerpo.slice(0, cuerpo.indexOf('\n}')).matchAll(/^ {2}(\w+)\??:/gm)].map(
      (m) => m[1],
    )
    expect(campos).toContain('e164')
    expect(campos.filter((c) => !nombrado(c))).toEqual([])
  })

  test('cada cosa que exporta el paquete está explicada', () => {
    const indice = leer('src/normalizer/index.ts')
    const exportados = [...indice.matchAll(/export (?:type )?\{([^}]+)\}/g)]
      .flatMap((m) => m[1].split(','))
      .map((s) => s.trim())
      .filter(Boolean)
    expect(exportados).toContain('normalizePhone')
    expect(exportados.filter((x) => !api.includes(x))).toEqual([])
  })
})

describe('links y rutas de los documentos', () => {
  test('cada link relativo de un .md apunta a un archivo que existe', () => {
    const rotos: string[] = []
    for (const doc of documentos()) {
      for (const m of leer(doc).matchAll(/\]\(([^)\s]+)\)/g)) {
        const destino = m[1].split('#')[0]
        if (!destino || /^[a-z]+:/.test(destino)) continue
        if (!existsSync(resolve(RAIZ, dirname(doc), destino))) rotos.push(`${doc}: ${m[1]}`)
      }
    }
    expect(rotos).toEqual([])
  })

  test('las carpetas y archivos que nombra la tabla del README existen', () => {
    const readme = leer('README.md')
    const tabla = readme.slice(
      readme.indexOf('## Cómo está organizado'),
      readme.indexOf('## Cómo se mide'),
    )
    const faltan: string[] = []
    for (const fila of tabla.split('\n').filter((l) => l.startsWith('| `'))) {
      const carpeta = fila.match(/^\| `([^`]+)`/)![1]
      if (!existsSync(join(RAIZ, carpeta))) faltan.push(carpeta)
      for (const [, archivo] of fila
        .slice(fila.indexOf('|', 2))
        .matchAll(/`([\w.-]+\.(?:ts|json|mjs|py))`/g)) {
        if (!existsSync(join(RAIZ, carpeta, archivo))) faltan.push(join(carpeta, archivo))
      }
    }
    expect(faltan).toEqual([])
  })
})

describe('CHANGELOG', () => {
  const changelog = leer('CHANGELOG.md')
  const versiones = [...changelog.matchAll(/^## \[([^\]]+)\](.*)$/gm)].map((m) => ({
    version: m[1],
    resto: m[2],
  }))

  test('la última versión es la de package.json', () => {
    const { version } = JSON.parse(leer('package.json')) as { version: string }
    expect(versiones[0].version).toBe(version)
  })

  // La 1.0.0 no tiene release en GitHub: solo lleva fecha.
  const SIN_RELEASE = ['1.0.0']

  test('cada versión tiene fecha y un link a su release', () => {
    const malas = versiones
      .filter(({ version, resto }) => {
        if (SIN_RELEASE.includes(version)) return !/^ - \d{4}-\d{2}-\d{2}$/.test(resto)
        const fecha = resto.match(/^ - (\d{4}-\d{2}-\d{2})$/)
        const link = new RegExp(
          `^\\[${version.replace(/\./g, '\\.')}\\]: https://github\\.com/\\S+/releases/tag/v${version.replace(/\./g, '\\.')}$`,
          'm',
        )
        return !fecha || Number.isNaN(Date.parse(fecha[1])) || !link.test(changelog)
      })
      .map((v) => v.version)
    expect(malas).toEqual([])
  })

  test('las versiones van de la más nueva a la más vieja, sin repetirse', () => {
    const numeros = versiones.map((v) => v.version.split('.').map(Number))
    for (let i = 1; i < numeros.length; i++) {
      const [a, b] = [numeros[i - 1], numeros[i]]
      const mayor = a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
      expect(
        mayor,
        `${versiones[i - 1].version} antes que ${versiones[i].version}`,
      ).toBeGreaterThan(0)
    }
  })
})
