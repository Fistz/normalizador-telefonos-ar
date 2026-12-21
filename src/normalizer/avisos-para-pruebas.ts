/** Para las pruebas: los avisos de una fila y de cada número de una celda con varios. */

import type { Aviso, CodigoAviso } from './avisos.ts'
import type { NormalizeResult } from './types.ts'

export function avisos(r: Pick<NormalizeResult, 'avisos' | 'partes'>): Aviso[] {
  return [...r.avisos, ...(r.partes ?? []).flatMap(avisos)]
}

export const codigos = (r: Pick<NormalizeResult, 'avisos' | 'partes'>): CodigoAviso[] =>
  avisos(r).map((a) => a.codigo)

export const internos = (r: Pick<NormalizeResult, 'avisos' | 'partes'>): string[] =>
  avisos(r).flatMap((a) => (a.codigo === 'interno' ? [a.internos] : []))
