/**
 * API pública: limpiar, estandarizar y clasificar teléfonos.
 *
 * Quien lo use debe importar desde aquí, no desde los submódulos:
 *
 *   import { enacomDesdeJson, normalizePhone } from 'normalizador-telefonos-ar'
 *
 * Así el interior del módulo se puede reorganizar sin romper a nadie.
 */

export { enacomDesdeJson, loadEnacom } from './enacom.ts'
export { normalizePhone } from './normalize.ts'
export { normalizeInBatches, normalizeList } from './batch.ts'
export { SIN_TELEFONO } from './helpers.ts'
export { esAvisoDeError } from './avisos.ts'
export type { Aviso, CodigoAviso } from './avisos.ts'
export type { Certeza, EnacomData, IndEntry, IndbloqEntry, NormalizeResult, Tipo } from './types.ts'
