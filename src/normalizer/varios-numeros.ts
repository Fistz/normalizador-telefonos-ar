/** Las celdas con dos o más teléfonos: cómo se separan y qué característica hereda cada uno. */

import { type Aviso, conAvisos, tieneAviso } from './avisos.ts'
import { AREAS_CON_CUATRO } from './caracteristica-vieja.ts'
import { errorResult, multiResult, removeExtension, sinCaracteristica } from './helpers.ts'
import { normalizarTalCual } from './leer-tal-cual.ts'
import { normalizePhone } from './normalize.ts'
import { exportable, noFigura } from './resultado.ts'
import type { IndEntry, IndbloqEntry, NormalizeResult } from './types.ts'

/**
 * Lee varios números de una celda. El 2º en adelante, si viene sin característica, toma la del
 * 1º ("03757 232345/15553456"). Si no encaja con esa característica, da error: no se inventa
 * AMBA.
 */
export function normalizarVarios(
  raw: string,
  partes: string[],
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult {
  const primero = normalizePhone(partes[0], indLookup, indbloqData)
  const ind = exportable(primero) && /^(11|[2-9]\d{1,3})$/.test(primero.indicativo)
  const resultados = [primero]
  const conCuatro = heredaCuatro(primero)
  for (const parte of partes.slice(1)) {
    resultados.push(
      ind && sinCaracteristica(parte)
        ? heredarCaracteristica(parte, primero.indicativo, indLookup, indbloqData, conCuatro)
        : normalizePhone(parte, indLookup, indbloqData),
    )
  }
  return multiResult(raw, resultados)
}

/** El 1º se actualizó con el 4 de la Res. 25/2011: el que hereda la característica también lo lleva. */
function heredaCuatro(r: NormalizeResult): boolean {
  return tieneAviso(r, 'caracteristica-vieja') && AREAS_CON_CUATRO.has(r.indicativo)
}

function heredarCaracteristica(
  parte: string,
  caracteristica: string,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
  conCuatro = false,
): NormalizeResult {
  const sinInterno = removeExtension(parte)
  const interno = parte.slice(sinInterno.length)
  let digitos = sinInterno.replace(/\D/g, '')
  let pusoCuatro = false
  if (conCuatro) {
    const con4 = abonadoConCuatro(digitos, caracteristica)
    pusoCuatro = con4 !== digitos
    digitos = con4
  }
  // Sin probar formatos mal escritos: un "dígito de más" rescatado acá sería un número inventado.
  const r = normalizarTalCual(`0${caracteristica} ${digitos}${interno}`, indLookup, indbloqData)
  if (noFigura(r)) return { ...r, original: parte }
  if (!exportable(r)) {
    return errorResult(parte, { codigo: 'no-encaja', caracteristica })
  }
  const avisos: Aviso[] = [{ codigo: 'heredada', caracteristica }]
  if (pusoCuatro) avisos.push({ codigo: 'caracteristica-vieja' })
  // El 0 lo puso esta función para leer el número, no venía escrito.
  avisos.push(...r.avisos.filter((a) => a.codigo !== 'cero-inicial'))
  return conAvisos({ ...r, original: parte }, avisos)
}

/** 6 dígitos (o 15 + 6) en una zona que ahora tiene 7: el 4 va adelante, después del 15 si hay. */
function abonadoConCuatro(digitos: string, caracteristica: string): string {
  const esperado = 10 - caracteristica.length
  const movil = digitos.startsWith('15')
  const local = movil ? digitos.slice(2) : digitos
  if (local.length !== esperado - 1) return digitos
  const subscriber = `4${local}`
  return movil ? `15${subscriber}` : subscriber
}

/**
 * "0297 4094636-4094686": todos los dígitos juntos no forman un número, pero partidos en un
 * guion o un espacio forman dos. Se parte solo si hay un único corte donde los dos lados se
 * leen (el 2º puede heredar la característica del 1º).
 */
export function partirEnDos(
  rawStr: string,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult | null {
  const sinInterno = removeExtension(rawStr)
  const interno = rawStr.slice(sinInterno.length)
  const trozos = sinInterno.split(/(\s*-\s*|\s+)/)
  const cortes: [string, string][] = []
  for (let k = 1; k < trozos.length; k += 2) {
    const izquierda = trozos.slice(0, k).join('').trim()
    const derecha = trozos
      .slice(k + 1)
      .join('')
      .trim()
    const primero = normalizarTalCual(izquierda, indLookup, indbloqData)
    if (!exportable(primero)) continue
    const segundo = sinCaracteristica(derecha)
      ? heredarCaracteristica(
          derecha,
          primero.indicativo,
          indLookup,
          indbloqData,
          heredaCuatro(primero),
        )
      : normalizarTalCual(derecha, indLookup, indbloqData)
    if (exportable(segundo)) cortes.push([izquierda, derecha + interno])
  }
  if (cortes.length !== 1) return null
  return normalizarVarios(rawStr, cortes[0], indLookup, indbloqData)
}

/**
 * Tres o más números unidos con guiones. Cada uno hereda la característica del 1º, salvo
 * que ya traiga la suya. Solo se parte si todas las partes tienen el largo exacto y se leen.
 */
export function partirEnVarios(
  rawStr: string,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult | null {
  const partes = removeExtension(rawStr)
    .split(/\s*-\s*/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (partes.length < 3) return null

  const primero = normalizarTalCual(partes[0], indLookup, indbloqData)
  if (!exportable(primero) || !/^(11|[2-9]\d{1,3})$/.test(primero.indicativo)) return null
  if (!largoJusto(partes[0], primero.indicativo)) return null

  const resultados = [primero]
  for (const parte of partes.slice(1)) {
    if (!largoJusto(parte, primero.indicativo)) return null
    const r = sinCaracteristica(parte)
      ? heredarCaracteristica(parte, primero.indicativo, indLookup, indbloqData, false)
      : normalizarTalCual(parte, indLookup, indbloqData)
    if (!exportable(r) && !noFigura(r)) return null
    resultados.push(r)
  }
  return multiResult(rawStr, resultados)
}

/**
 * "4374242-155792222": ni el fijo ni el celular traen característica (va en otra columna, como
 * la localidad), así que no hay ningún número de la celda del que agarrarse para heredarla. Sin
 * esto, los dígitos de los dos quedaban pegados y el error no avisaba que eran dos números.
 */
export function partirBareEnVarios(
  rawStr: string,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult | null {
  const sinInterno = removeExtension(rawStr)
  const interno = rawStr.slice(sinInterno.length)
  const partes = sinInterno
    .split(/\s*-\s*/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (partes.length < 2) return null
  if (!partes.every((parte) => sinCaracteristica(parte))) return null

  const resultados = partes.map((parte, i) =>
    normalizarTalCual(i === partes.length - 1 ? parte + interno : parte, indLookup, indbloqData),
  )
  return multiResult(rawStr, resultados)
}

/** Largo justo de cualquier parte: el abonado de esa característica, con o sin 15, o un número completo. */
function largoJusto(parte: string, area: string): boolean {
  const d = removeExtension(parte).replace(/\D/g, '').replace(/^0/, '')
  const abonado = 10 - area.length
  if (d.length === abonado && /^[2-9]/.test(d)) return true
  if (d.startsWith('15') && d.length === abonado + 2 && /^[2-9]/.test(d.slice(2))) return true
  // Número completo, con su propia característica.
  return d.length === 10 || (d.length === 12 && /^\d{2,4}15\d+$/.test(d))
}
