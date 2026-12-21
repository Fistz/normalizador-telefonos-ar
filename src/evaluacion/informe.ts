/**
 * Junta la muestra, las invariantes y el banco en un solo informe.
 * Los números salen de correr el normalizador: no hay una tabla escrita a mano.
 */

import { SEMILLA_BANCO, SEMILLA_MUESTRA, hexSemilla } from './azar'
import { evaluarBanco, type Categoria, type Conteo, type Familia } from './banco'
import { cargarCopia } from './copia'
import { VARIANTES_CERRADAS, evaluarInvariantes, type ResultadoInvariantes } from './invariantes'
import {
  ESTRATOS,
  POR_ESTRATO,
  muestraEstratificada,
  tituloEstrato,
  type NumeroEnacom,
} from './muestra'

interface Informe {
  copia: string
  muestra: NumeroEnacom[]
  invariantes: ResultadoInvariantes
  categorias: Categoria[]
  violaciones: number
  /** La suite puede fallar: invariante cerrada rota, o un bloque inexistente exportado. */
  ok: boolean
}

let cache: Informe | undefined

export function correrEvaluacion(): Informe {
  if (cache) return cache
  const copia = cargarCopia()
  const muestra = muestraEstratificada(copia, SEMILLA_MUESTRA)
  const invariantes = evaluarInvariantes(copia, muestra)
  const categorias = evaluarBanco(copia)
  const violaciones = invariantes.violaciones + categorias.reduce((s, c) => s + c.violaciones, 0)
  const ok = invariantes.fallos.length === 0 && violaciones === 0
  cache = { copia: copia.copia, muestra, invariantes, categorias, violaciones, ok }
  return cache
}

function fraccion(c: Conteo | null): string {
  if (!c || c.n === 0) return '—'
  return `${c.ok}/${c.n}`
}

function sumar(cats: Categoria[], campo: 'lectura' | 'tipo' | 'tipoSiLee' | 'abstencion'): Conteo {
  const total = { ok: 0, n: 0 }
  for (const c of cats) {
    const m = c[campo]
    if (!m) continue
    total.ok += m.ok
    total.n += m.n
  }
  return total
}

function de(cats: Categoria[], familia: Familia): Categoria[] {
  return cats.filter((c) => c.familia === familia)
}

function lineaExtra(cat: Categoria): string {
  const pares = Object.entries(cat.extra).sort((a, b) => (a[0] < b[0] ? -1 : 1))
  if (pares.length === 0) return ''
  return pares.map(([k, v]) => `${k} ${v}`).join(', ')
}

/** Bloque estable que `docs/prueba-de-calidad.md` tiene que citar tal cual. */
export function bloqueResultados(inf: Informe): string {
  const inv = inf.invariantes
  const lineas = [
    `Copia de ENACOM: ${inf.copia}`,
    `Semilla de la muestra: ${hexSemilla(SEMILLA_MUESTRA)}`,
    `Semilla del banco: ${hexSemilla(SEMILLA_BANCO)}`,
    `Muestra: ${inf.muestra.length} números, ${POR_ESTRATO} por estrato`,
    ...ESTRATOS.map((e) => {
      const n = inf.muestra.filter((m) => m.estrato === e).length
      return `  ${e}: ${n} (${tituloEstrato(e)})`
    }),
    `Variantes cerradas: ${VARIANTES_CERRADAS.length}`,
    `Invariancia: ${inv.coinciden}/${inv.comparaciones}`,
    `Certeza distinta, con el mismo E.164 y el mismo tipo: ${inv.certezaDistinta}`,
    ...inv.certezaPorVariante.map((v) => `  certeza ${v.variante}: ${v.casos}`),
    `Violaciones de bloque: ${inf.violaciones}`,
    'Banco:',
  ]
  for (const c of inf.categorias) {
    const cols = [
      c.id,
      `casos ${c.casos}`,
      `lectura ${fraccion(c.lectura)}`,
      `tipo ${fraccion(c.tipo)}`,
      `tipo si lee ${fraccion(c.tipoSiLee)}`,
      `abstención ${fraccion(c.abstencion)}`,
      `violaciones ${c.violaciones}`,
    ]
    lineas.push(`  ${cols.join(' | ')}`)
    const extra = lineaExtra(c)
    if (extra) lineas.push(`    ${extra}`)
  }
  const bloque = de(inf.categorias, 'bloque')
  lineas.push(
    `Lectura, categorías con E.164 esperado: ${fraccion(sumar(inf.categorias, 'lectura'))}`,
    `Lectura de bloque ENACOM (incluye los patrones que hoy fallan): ${fraccion(sumar(bloque, 'lectura'))}`,
    `Tipo de bloque ENACOM, sobre todos los casos: ${fraccion(sumar(bloque, 'tipo'))}`,
    `Tipo de bloque ENACOM, cuando el E.164 ya coincidió: ${fraccion(sumar(bloque, 'tipoSiLee'))}`,
    `Tipo de numeración nacional (0800/0810): ${fraccion(sumar(de(inf.categorias, 'nacional'), 'tipo'))}`,
    `Tipo extranjero: ${fraccion(sumar(de(inf.categorias, 'extranjero'), 'tipo'))}`,
    `Abstención, donde se espera no exportar un geográfico: ${fraccion(sumar(inf.categorias, 'abstencion'))}`,
  )
  return lineas.join('\n')
}

export function textoInforme(inf: Informe): string {
  const partes = [
    'Evaluación del normalizador',
    'Los números salen de esta corrida. El detalle de qué mide cada fila está en docs/prueba-de-calidad.md.',
    '',
    bloqueResultados(inf),
    '',
    'Ejemplos de lo que no coincidió',
  ]
  if (inf.invariantes.fallos.length === 0) {
    partes.push('Invariancia cerrada: ninguno.')
  } else {
    for (const f of inf.invariantes.fallos) {
      partes.push(`  ${f.variante} ${f.entrada} esperado ${f.esperado} obtuvo ${f.obtenido}`)
    }
  }
  for (const c of inf.categorias) {
    if (c.ejemplos.length === 0) continue
    partes.push(`${c.id}:`)
    for (const e of c.ejemplos) partes.push(`  ${e}`)
  }
  partes.push('')
  return partes.join('\n')
}
