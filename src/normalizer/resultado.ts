/** Las preguntas que se le hacen a un resultado para decidir cómo seguir. */

import { tieneAviso } from './avisos.ts'
import type { NormalizeResult } from './types.ts'

export const leido = (r: NormalizeResult) => !r.error && !/extranjero/i.test(r.tipo)
/** Leído y con un número para importar (una celda "sin teléfono" se lee, pero no exporta nada). */
export const exportable = (r: NormalizeResult) => leido(r) && r.e164 !== ''
/**
 * Bien armado pero fuera de todo bloque de ENACOM: no se exporta, pero sirve para saber
 * que un corte o un rescate armó un número con la forma correcta.
 */
export const noFigura = (r: NormalizeResult) =>
  r.error && !!r.sugerencia && tieneAviso(r, 'no-figura')
