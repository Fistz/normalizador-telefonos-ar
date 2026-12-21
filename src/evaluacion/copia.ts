/**
 * La copia de ENACOM que publica el repo. La evaluación no usa otra fuente.
 */

import { readFileSync } from 'node:fs'
import {
  enacomDesdeJson,
  type IndEntry,
  type IndbloqEntry,
  type NormalizeResult,
} from '../normalizer'

export interface CopiaEnacom {
  ind: Record<string, IndEntry>
  ib: Record<string, IndbloqEntry>
  bloques: Set<string>
  /** Fecha de la copia, como está en el JSON (`meta.numeracion.copia`). */
  copia: string
  areas: string[]
}

let cache: CopiaEnacom | undefined

export function cargarCopia(): CopiaEnacom {
  if (cache) return cache
  const ruta = new URL('../../datos/enacom_lookup.json', import.meta.url)
  const raw: { meta?: { numeracion?: { copia?: string } } } = JSON.parse(readFileSync(ruta, 'utf8'))
  const { indLookup: ind, indbloqData: ib } = enacomDesdeJson(raw)
  cache = {
    ind,
    ib,
    bloques: new Set(Object.keys(ib)),
    copia: raw.meta?.numeracion?.copia ?? '',
    areas: Object.keys(ind).sort(),
  }
  return cache
}

/** El bloque de 8, 7 o 6 dígitos que el normalizador miraría primero. */
export function bloqueDe(bloques: Set<string>, nacional: string): string | null {
  for (const n of [8, 7, 6]) {
    if (nacional.length < n) continue
    const prefijo = nacional.slice(0, n)
    if (bloques.has(prefijo)) return prefijo
  }
  return null
}

/** 10 dígitos nacionales de un E.164 argentino, o null si no es geográfico ni nacional. */
function nacionalDe(e164: string): string | null {
  if (!e164.startsWith('+')) return null
  const d = e164.slice(1)
  if (!/^\d+$/.test(d)) return null
  if (d.startsWith('549') && d.length === 13) return d.slice(3)
  if (d.startsWith('54') && d.length === 12) return d.slice(2)
  return null
}

/** 0800, 0810, 0600 y 0610 no tienen bloque geográfico. */
function esNoGeografico(nacional: string): boolean {
  return /^(800|810|600|610)/.test(nacional)
}

function partesE164(r: NormalizeResult): string[] {
  if (!r.e164) return []
  return r.e164
    .split(' | ')
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * Hay un E.164 argentino geográfico (fijo o celular) listo para exportar.
 * Un 0800 completo no cuenta: no sale de un bloque. Una sugerencia con error tampoco.
 */
export function exportaGeografico(r: NormalizeResult): boolean {
  if (r.error || !r.e164) return false
  return partesE164(r).some((e) => {
    const nac = nacionalDe(e)
    return !!nac && !esNoGeografico(nac)
  })
}

/**
 * Se exportó como válido un número argentino geográfico cuyo bloque no está en la copia.
 * Es el chequeo de seguridad: tiene que dar siempre falso.
 */
export function esViolacion(r: NormalizeResult, bloques: Set<string>): boolean {
  if (r.error || !r.e164) return false
  return partesE164(r).some((e) => {
    const nac = nacionalDe(e)
    if (!nac || esNoGeografico(nac)) return false
    return bloqueDe(bloques, nac) === null
  })
}
