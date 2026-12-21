/**
 * Arma números a partir de los bloques de la copia de ENACOM.
 *
 * El abonado de relleno sale de la clave del bloque y de una sal, no de un
 * archivo. Si el relleno cae en un bloque más largo, se prueba otra sal: el
 * número tiene que pertenecer al bloque que se eligió.
 */

import { allSameDigits, hasObviousRepetition } from '../normalizer/helpers'
import { barajar, mulberry32, semillaDe } from './azar'
import { bloqueDe, type CopiaEnacom } from './copia'

export type Estrato =
  | 'amba-fijo'
  | 'amba-cel'
  | 'interior-3-fijo'
  | 'interior-3-cel'
  | 'interior-4-fijo'
  | 'interior-4-cel'

export const ESTRATOS: readonly Estrato[] = [
  'amba-fijo',
  'amba-cel',
  'interior-3-fijo',
  'interior-3-cel',
  'interior-4-fijo',
  'interior-4-cel',
]

/** Cuántos bloques toma la muestra de invariantes en cada estrato. */
export const POR_ESTRATO = 40

export interface NumeroEnacom {
  bloque: string
  area: string
  local: string
  nacional: string
  tipoBloque: 'FIJO' | 'CEL'
  tipo: 'fijo' | 'celular'
  e164: string
  provincia: string
  estrato: Estrato | null
}

function estratoDe(area: string, tipo: 'FIJO' | 'CEL'): Estrato | null {
  const clase = tipo === 'FIJO' ? 'fijo' : 'cel'
  if (area === '11') return `amba-${clase}`
  if (area.length === 3) return `interior-3-${clase}`
  if (area.length === 4) return `interior-4-${clase}`
  return null
}

export function tituloEstrato(estrato: Estrato): string {
  const tipoNombre = estrato.endsWith('-fijo') ? 'fijo' : 'celular'
  if (estrato.startsWith('amba')) return `AMBA y CABA, característica 11, ${tipoNombre}`
  if (estrato.startsWith('interior-3')) return `Interior, característica de 3, ${tipoNombre}`
  return `Interior, característica de 4, ${tipoNombre}`
}

function colaDe(bloque: string, sal: number): string {
  let h = (0x811c9dc5 ^ sal) >>> 0
  for (let i = 0; i < bloque.length; i++) {
    h = Math.imul(h ^ bloque.charCodeAt(i), 0x01000193)
  }
  let s = ''
  for (let i = 0; i < 8; i++) {
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995) >>> 0
    s += String(2 + (h % 8))
  }
  return s
}

function armarNumero(copia: CopiaEnacom, bloque: string, sal: number): NumeroEnacom | null {
  const info = copia.ib[bloque]
  if (!info || (info.tipo !== 'FIJO' && info.tipo !== 'CEL')) return null
  const area = info.indicativo
  if (!copia.ind[area]) return null
  const largoLocal = 10 - area.length
  if (largoLocal < 6 || largoLocal > 8) return null
  const local = (bloque + colaDe(bloque, sal)).slice(area.length, 10)
  if (local.length !== largoLocal || !/^[2-9]/.test(local)) return null
  const nacional = area + local
  if (bloqueDe(copia.bloques, nacional) !== bloque) return null
  if (allSameDigits(nacional) || hasObviousRepetition(nacional)) return null
  const tipoBloque = info.tipo
  return {
    bloque,
    area,
    local,
    nacional,
    tipoBloque,
    tipo: tipoBloque === 'CEL' ? 'celular' : 'fijo',
    e164: tipoBloque === 'CEL' ? `+549${nacional}` : `+54${nacional}`,
    provincia: info.provincia ?? copia.ind[area].provincia,
    estrato: estratoDe(area, tipoBloque),
  }
}

function armarConSal(copia: CopiaEnacom, bloque: string, sales = 16): NumeroEnacom | null {
  for (let sal = 0; sal < sales; sal++) {
    const n = armarNumero(copia, bloque, sal)
    if (n) return n
  }
  return null
}

function clavesOrdenadas(copia: CopiaEnacom, acepta: (bloque: string) => boolean): string[] {
  return Object.keys(copia.ib)
    .filter(acepta)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
}

/** Los primeros `cantidad` bloques que se pueden armar, en el orden de la semilla. */
export function tomarNumeros(
  copia: CopiaEnacom,
  semilla: number,
  cantidad: number,
  acepta: (bloque: string) => boolean = () => true,
): NumeroEnacom[] {
  const orden = barajar(clavesOrdenadas(copia, acepta), mulberry32(semilla))
  const out: NumeroEnacom[] = []
  for (const bloque of orden) {
    const n = armarConSal(copia, bloque)
    if (!n) continue
    out.push(n)
    if (out.length === cantidad) return out
  }
  throw new Error(
    `No alcanzaron los bloques (semilla ${semilla}): salieron ${out.length} de ${cantidad}`,
  )
}

export function muestraEstratificada(copia: CopiaEnacom, semilla: number): NumeroEnacom[] {
  const out: NumeroEnacom[] = []
  for (const estrato of ESTRATOS) {
    const grupo = tomarNumeros(copia, semillaDe(semilla, estrato), POR_ESTRATO, (bloque) => {
      const info = copia.ib[bloque]
      if (info.tipo !== 'FIJO' && info.tipo !== 'CEL') return false
      return estratoDe(info.indicativo, info.tipo) === estrato
    })
    out.push(...grupo)
  }
  return out
}

export function guion(local: string): string {
  return `${local.slice(0, -4)}-${local.slice(-4)}`
}

export function puntos(local: string): string {
  return `${local.slice(0, -4)}.${local.slice(-4)}`
}
