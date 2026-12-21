/**
 * Compara el normalizador de esta carpeta con el de otra versión (por defecto origin/main) sobre
 * toda la tabla de ENACOM.
 *
 * Arma un número inventado por cada bloque de ENACOM y lo escribe de varias formas comunes
 * (con 0, con 15, con +54, con guion, con interno...). Después:
 *   1. Lo que la otra versión lee bien tiene que salir idéntico acá. Si no, es una regresión.
 *   2. Lo que la otra versión no lee y acá sí, se lista como cambio (para revisar que sea a propósito).
 *   3. Escribe cada número con los formatos mal escritos y cuenta cuántos se rescatan
 *      al número correcto y cuántos salen con un número distinto (eso sería un rescate equivocado).
 *
 *   npx jiti scripts/comparar-con-main.ts [--ref origin/main]
 *
 * Sale con código 1 si hay regresiones o rescates equivocados. Tarda menos de un minuto.
 * También corre solo en los PRs que tocan el normalizador (.github/workflows/normalizador.yml).
 */

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createJiti } from 'jiti'
import { normalizePhone as actual } from '../src/normalizer/normalize'
import { copiaDelRepo } from '../src/normalizer/enacom-para-pruebas'
import type { NormalizeResult } from '../src/normalizer/types'

type Normalizar = typeof actual

const args = process.argv.slice(2)
const ref = args.includes('--ref') ? args[args.indexOf('--ref') + 1] : 'origin/main'

// La otra versión del normalizador se copia de git a una carpeta temporal dentro de
// node_modules, para que encuentre las mismas librerías (libphonenumber-js).
mkdirSync('node_modules/.cache', { recursive: true })
const carpeta = mkdtempSync(join('node_modules/.cache', 'normalizador-'))
const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 26 })
for (const archivo of git('ls-tree', '--name-only', ref, 'src/normalizer/').split('\n')) {
  if (!archivo.endsWith('.ts') || archivo.endsWith('.test.ts')) continue
  const destino = join(carpeta, archivo)
  mkdirSync(join(destino, '..'), { recursive: true })
  writeFileSync(destino, git('show', `${ref}:${archivo}`))
}
const jiti = createJiti(import.meta.url)
const { normalizePhone: anterior } = (await jiti.import(
  join(process.cwd(), carpeta, 'src/normalizer/normalize.ts'),
)) as { normalizePhone: Normalizar }

const { indLookup: ind, indbloqData: ib } = copiaDelRepo()

const leido = (r: NormalizeResult) => !r.error && !/extranjero/i.test(r.tipo)
// Una versión anterior puede explicar cada resultado con una frase (`nota`) en vez de códigos:
// se la deja afuera y se compara todo lo demás.
const sinExplicacion = (r: object) =>
  JSON.stringify(
    Object.entries(r)
      .filter(([k]) => !['nota', 'avisos', 'partes'].includes(k))
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  )
const mismo = (a: NormalizeResult, b: NormalizeResult) =>
  'avisos' in a ? JSON.stringify(a) === JSON.stringify(b) : sinExplicacion(a) === sinExplicacion(b)
const porQue = (r: NormalizeResult) => r.e164 || r.avisos?.map((a) => a.codigo).join(', ') || ''

// Un número por bloque: el bloque y después dígitos de relleno hasta llegar a 10.
const RELLENO = '3579246813'
const numeros = Object.entries(ib).map(([bloque, v]) => ({
  caract: v.indicativo,
  local: (bloque + RELLENO).slice(v.indicativo.length, 10),
}))

const conGuion = (local: string) => `${local.slice(0, -4)}-${local.slice(-4)}`
function formasComunes({ caract, local }: { caract: string; local: string }): string[] {
  const formas = [
    `0${caract} ${local}`,
    `${caract} ${local}`,
    `${caract}${local}`,
    `(0${caract}) ${conGuion(local)}`,
    `0${caract} 15 ${local}`,
    `${caract} 15-${conGuion(local)}`,
    `+54 9 ${caract} ${local}`,
    `+54 ${caract} ${local}`,
    `54${caract}${local}`,
    `0${caract}-${local} int 12`,
  ]
  if (caract === '11') formas.push(local, `15 ${conGuion(local)}`)
  return formas
}

// Los formatos mal escritos, con el número bien escrito con el que se comparan.
function formasMalEscritas({ caract, local }: { caract: string; local: string }) {
  const bien = `0${caract} ${local}`
  const out = [
    { regla: 'repetida', entrada: `0${caract} 0${caract}-${local}`, bien },
    { regla: 'invertidos', entrada: `${local} 0${caract}`, bien },
  ]
  if (caract.length === 3) {
    out.push({ regla: 'dígito de más', entrada: `${caract}${local[0]} ${local}`, bien })
  }
  return out
}

let total = 0
const regresiones: string[] = []
const cambios: string[] = []
for (const n of numeros) {
  for (const entrada of formasComunes(n)) {
    total++
    const antes = anterior(entrada, ind, ib)
    const ahora = actual(entrada, ind, ib)
    if (mismo(antes, ahora)) continue
    const linea = `${entrada}: ${porQue(antes)} → ${porQue(ahora)}`
    if (leido(antes)) regresiones.push(linea)
    else cambios.push(linea)
  }
}

// "Ya se leía" son entradas que la otra versión ya leía como otro número: no llegan a las
// reglas de formatos mal escritos (que solo actúan sobre lo que no se pudo leer) y ya estaban así.
type Conteo = { bien: number; noLeido: number; yaSeLeia: string[]; distinto: string[] }
const rescates: Record<string, Conteo> = {}
for (const n of numeros) {
  for (const { regla, entrada, bien } of formasMalEscritas(n)) {
    const r = (rescates[regla] ??= { bien: 0, noLeido: 0, yaSeLeia: [], distinto: [] })
    const esperado = actual(bien, ind, ib)
    if (!leido(esperado)) continue
    const obtenido = actual(entrada, ind, ib)
    const linea = `${entrada}: ${obtenido.e164} (esperado ${esperado.e164})`
    if (!leido(obtenido)) r.noLeido++
    else if (obtenido.e164 === esperado.e164) r.bien++
    else if (leido(anterior(entrada, ind, ib))) r.yaSeLeia.push(linea)
    else r.distinto.push(linea)
  }
}

const muestra = (lista: string[]) => lista.slice(0, 15).map((l) => `    ${l}`)
console.log(
  [
    `Comparación con ${ref} sobre ${numeros.length} bloques de ENACOM y ${total} números escritos de formas comunes`,
    '',
    `1. Regresiones (salía bien y ahora sale distinto): ${regresiones.length}`,
    ...muestra(regresiones),
    `2. Cambios en números que antes no se leían: ${cambios.length}`,
    ...muestra(cambios),
    '3. Formatos mal escritos:',
    ...Object.entries(rescates).flatMap(([regla, r]) => [
      `   ${regla}: ${r.bien} rescatados bien, ${r.noLeido} sin leer, ${r.distinto.length} rescatados con otro número`,
      ...muestra(r.distinto),
      ...(r.yaSeLeia.length
        ? [
            `     y ${r.yaSeLeia.length} que ${ref} ya leía como otro número (no los toca esa regla):`,
          ]
        : []),
      ...muestra(r.yaSeLeia).slice(0, 5),
    ]),
  ].join('\n'),
)

const equivocados = Object.values(rescates).reduce((s, r) => s + r.distinto.length, 0)
process.exit(regresiones.length + equivocados > 0 ? 1 : 0)
