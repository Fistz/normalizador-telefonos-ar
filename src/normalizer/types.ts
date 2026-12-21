/**
 * Tipos compartidos del normalizador de teléfonos argentinos.
 */

import type { Aviso } from './avisos.ts'

export interface IndEntry {
  localidad: string
  provincia: string
  tipo: string
}

export interface IndbloqEntry {
  localidad: string
  tipo: string
  indicativo: string
  /** Solo si el pueblo del bloque está en otra provincia que su característica. */
  provincia?: string
}

export interface EnacomData {
  indLookup: Record<string, IndEntry>
  indbloqData: Record<string, IndbloqEntry>
}

/** Qué tan seguro está el resultado. «-» cuando no hay número que calificar. */
export type Certeza = 'Alta' | 'Media' | 'Baja' | '-'

/**
 * Qué clase de número es. Un código, no una frase: las palabras las pone quien lo use.
 * Vacío cuando hay error. Detalle de cada uno en docs/manual-de-uso.md.
 */
export type Tipo =
  | 'fijo'
  | 'celular'
  | '0800'
  | '0810'
  | '0600'
  | '0610'
  | 'extranjero'
  | 'probable-extranjero'
  | 'sin-telefono'
  | ''

export interface NormalizeResult {
  original: string
  normalizado: string
  e164: string
  indicativo: string
  localidad: string
  provincia: string
  /**
   * Un `Tipo`. En una celda con varios teléfonos distintos, el de cada uno separados por
   * « | » y en el mismo orden que `e164`: "celular | fijo".
   */
  tipo: string
  certeza: Certeza
  /** Lo que hay para contar de este número, en códigos. */
  avisos: Aviso[]
  /** Solo en una celda con varios teléfonos: cada uno por separado. */
  partes?: NormalizeResult[]
  error: boolean
  /**
   * Número propuesto para revisar (S1 o S2). No se exporta: e164 queda vacío hasta que
   * se acepta.
   */
  sugerencia?: string
}
