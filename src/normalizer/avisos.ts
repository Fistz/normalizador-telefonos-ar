/**
 * Lo que la lógica tiene para contar de un número: un código y sus datos, sin frases.
 * Las palabras las pone quien lo use: acá no hay frases.
 *
 * Una lista vacía quiere decir que no hay nada que contar.
 */

import type { NormalizeResult } from './types.ts'

/** Avisos sin datos. */
type Simple =
  // La celda
  | 'sin-telefono'
  // Errores: la fila no sale para importar
  | 'muy-corto'
  | 'numero-de-servicio'
  | 'no-es-telefono'
  | 'varios-en-el-campo'
  | 'todos-iguales'
  | 'patron-repetido'
  | 'notacion-cientifica'
  | 'parece-fecha'
  | 'falta-caracteristica'
  | 'empieza-con-0-o-1'
  // Formatos mal escritos que se rescataron
  | 'repetida'
  | 'area-de-mas'
  | 'quince-adelante'
  | 'cero-sobrante'
  | 'doble-cero'
  | 'gratuito-de-mas'
  | 'digito-de-mas'
  | 'nueve-despues'
  | 'invertidos'
  | 'caracteristica-vieja'
  // Lectura
  | 'celular-9'
  | 'celular-15'
  | 'doble-9-y-15'
  | 'quince-sin-caracteristica'
  | 'caracteristica-11-inferida'
  | 'cero-inicial'
  | 'quince-en-fijo'
  | 'posible-redondeo'
  // Extranjeros
  | 'extranjero-verificar'
  | 'verificar-a-mano'

export type Aviso =
  | { codigo: Simple }
  | { codigo: 'interno'; internos: string }
  | { codigo: 'regla'; regla: 'R1' | 'R2' | 'R3' | 'R4' }
  | { codigo: 'codigo-pais'; prefijo: '0054' | '054' | '54' }
  | { codigo: 'numero-nacional'; prefijo: string }
  | { codigo: 'nacional-con-otro-largo'; prefijo: string }
  | { codigo: 'nacional-incompleto'; prefijo: string }
  | { codigo: 'indicativo-no-reconocido'; digitos: string }
  | { codigo: 'longitud-inusual'; tiene: number; espera: number; caracteristica: string }
  | { codigo: 'no-figura'; numero: string }
  /** Los mismos dígitos también pueden ser este otro número argentino. */
  | { codigo: 'otra-lectura'; numero: string }
  /** `pais` falta cuando el código no está en la tabla: `prefijo` son los primeros dígitos. */
  | { codigo: 'extranjero'; prefijo: string; pais?: string }
  | { codigo: 'libphonenumber'; valido: boolean; tipo: 'celular' | 'fijo' | 'otro' | 'desconocido' }
  | { codigo: 'probable-extranjero'; prefijo: string; pais: string }
  | { codigo: 'posible-extranjero'; prefijo: string; pais: string }
  /** Escrito como en `pais`, sin su código (`prefijo`). Acompaña a `indicativo-no-reconocido`. */
  | { codigo: 'falta-codigo-de-pais'; prefijo: string; pais: string }
  /** Lo que venía escrito después del número. */
  | { codigo: 'texto-aparte'; texto: string }
  | { codigo: 'rango'; hasta: string }
  | { codigo: 'heredada'; caracteristica: string }
  | { codigo: 'no-encaja'; caracteristica: string }
  | { codigo: 'sugerencia-cuatro'; numero: string }
  | { codigo: 'sugerencia-localidad'; caracteristica: string; numero: string }
  | { codigo: 'sugerencia-provincia'; caracteristica: string; numero: string }
  /** La celda trae varios teléfonos: cada uno está en `partes`, con sus propios avisos. */
  | { codigo: 'varios'; cantidad: number }

export type CodigoAviso = Aviso['codigo']

/** Los que abren un resultado con error. */
const DE_ERROR = new Set<CodigoAviso>([
  'muy-corto',
  'numero-de-servicio',
  'no-es-telefono',
  'varios-en-el-campo',
  'todos-iguales',
  'patron-repetido',
  'notacion-cientifica',
  'parece-fecha',
  'falta-caracteristica',
  'empieza-con-0-o-1',
  'nacional-incompleto',
  'indicativo-no-reconocido',
  'longitud-inusual',
  'no-figura',
  'no-encaja',
])

export const esAvisoDeError = (codigo: CodigoAviso) => DE_ERROR.has(codigo)

type ConAvisos = Pick<NormalizeResult, 'avisos' | 'partes'>

/** El primer aviso con ese código, mirando también cada número de una celda con varios. */
export function buscarAviso<C extends CodigoAviso>(
  r: ConAvisos,
  codigo: C,
  sirve: (aviso: Extract<Aviso, { codigo: C }>) => boolean = () => true,
): Extract<Aviso, { codigo: C }> | undefined {
  for (const aviso of r.avisos) {
    if (aviso.codigo === codigo && sirve(aviso as Extract<Aviso, { codigo: C }>)) {
      return aviso as Extract<Aviso, { codigo: C }>
    }
  }
  for (const parte of r.partes ?? []) {
    const encontrado = buscarAviso(parte, codigo, sirve)
    if (encontrado) return encontrado
  }
  return undefined
}

export const tieneAviso = (r: ConAvisos, codigo: CodigoAviso) =>
  buscarAviso(r, codigo) !== undefined

/** El resultado con estos avisos. */
export function conAvisos<T extends object>(r: T, avisos: Aviso[]): T & { avisos: Aviso[] } {
  return { ...r, avisos }
}
