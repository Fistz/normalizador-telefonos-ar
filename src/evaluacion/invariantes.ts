/**
 * Variantes de escritura del mismo número.
 *
 * El conjunto cerrado son formatos que el plan y el normalizador tratan como
 * el mismo abonado: con o sin 0, con o sin 15 separado, +54, +54 9, guiones,
 * paréntesis, espacios y puntos. El E.164 y el tipo tienen que coincidir con
 * el bloque de ENACOM. La certeza puede bajar (un fijo escrito con 15 queda
 * en Media): no forma parte de la invariante.
 *
 * El 15 pegado a la característica (sin espacio: `1511…`, `15-11-…`, `15.11.…`)
 * entra en el conjunto cerrado: es el mismo abonado, con la certeza en Media,
 * igual que cuando el 15 va adelante y hay un espacio.
 */

import { normalizePhone, type NormalizeResult } from '../normalizer'
import { esViolacion, type CopiaEnacom } from './copia'
import { guion, puntos, type NumeroEnacom } from './muestra'

const codigos = (r: NormalizeResult) => r.avisos.map((a) => a.codigo).join(', ')

export interface Variante {
  id: string
  texto: (n: NumeroEnacom) => string
}

export const VARIANTES_CERRADAS: readonly Variante[] = [
  { id: 'con 0', texto: (n) => `0${n.area} ${n.local}` },
  { id: 'sin 0', texto: (n) => `${n.area} ${n.local}` },
  { id: 'pegado', texto: (n) => `${n.area}${n.local}` },
  { id: 'paréntesis', texto: (n) => `(0${n.area}) ${guion(n.local)}` },
  { id: '+54 con paréntesis', texto: (n) => `+54 (0${n.area}) ${n.local}` },
  { id: 'guiones', texto: (n) => `0${n.area}-${guion(n.local)}` },
  { id: 'puntos', texto: (n) => `0${n.area}.${puntos(n.local)}` },
  { id: 'espacios', texto: (n) => `0${n.area} ${n.local.slice(0, -4)} ${n.local.slice(-4)}` },
  { id: 'espaciado', texto: (n) => `0 ${n.area} ${[...n.local].join(' ')}` },
  { id: '+54', texto: (n) => `+54 ${n.area} ${guion(n.local)}` },
  { id: '+54 pegado', texto: (n) => `+54${n.area}${n.local}` },
  { id: '54 sin más', texto: (n) => `54${n.area}${n.local}` },
  { id: '0054', texto: (n) => `0054${n.area}${n.local}` },
  { id: '+54 9', texto: (n) => `+54 9 ${n.area} ${n.local}` },
  { id: '+549', texto: (n) => `+549${n.area}${n.local}` },
  { id: 'con 15', texto: (n) => `0${n.area} 15 ${n.local}` },
  { id: '15 con guion', texto: (n) => `${n.area} 15-${guion(n.local)}` },
  { id: '15 y +54 9', texto: (n) => `+54 9 ${n.area} 15 ${n.local}` },
  { id: '15 adelante', texto: (n) => `15 ${n.area} ${n.local}` },
  { id: '(15) adelante', texto: (n) => `(15) ${n.area} ${n.local}` },
  { id: 'puntos y 15', texto: (n) => `0${n.area}.15.${puntos(n.local)}` },
  { id: '15 pegado', texto: (n) => `15${n.area}${n.local}` },
  { id: '15 con guiones pegados', texto: (n) => `15-${n.area}-${guion(n.local)}` },
  { id: '15 con puntos pegados', texto: (n) => `15.${n.area}.${puntos(n.local)}` },
]

interface FalloInvariante {
  entrada: string
  variante: string
  area: string
  tipoBloque: string
  esperado: string
  obtenido: string
  avisos: string
}

export interface ResultadoInvariantes {
  numeros: number
  variantes: number
  comparaciones: number
  coinciden: number
  /** Mismo E.164 y tipo, pero la certeza cambió. No rompe la invariante. */
  certezaDistinta: number
  certezaPorVariante: { variante: string; casos: number }[]
  fallos: FalloInvariante[]
  violaciones: number
}

function firma(r: NormalizeResult): string {
  return `${r.e164}|${r.tipo}`
}

export function evaluarInvariantes(
  copia: CopiaEnacom,
  numeros: readonly NumeroEnacom[],
): ResultadoInvariantes {
  const fallos: FalloInvariante[] = []
  const certeza = new Map<string, number>()
  let coinciden = 0
  let certezaDistinta = 0
  let violaciones = 0
  let comparaciones = 0

  for (const n of numeros) {
    for (const v of VARIANTES_CERRADAS) {
      comparaciones++
      const entrada = v.texto(n)
      const r = normalizePhone(entrada, copia.ind, copia.ib)
      if (esViolacion(r, copia.bloques)) violaciones++
      const mismo = !r.error && r.e164 === n.e164 && r.tipo === n.tipo
      if (mismo) {
        coinciden++
        if (r.certeza !== 'Alta') {
          certezaDistinta++
          certeza.set(v.id, (certeza.get(v.id) ?? 0) + 1)
        }
        continue
      }
      if (fallos.length < 12) {
        fallos.push({
          entrada,
          variante: v.id,
          area: n.area,
          tipoBloque: n.tipoBloque,
          esperado: `${n.e164}|${n.tipo}`,
          obtenido: r.error ? `ERROR ${codigos(r)}` : firma(r),
          avisos: codigos(r),
        })
      }
    }
  }

  return {
    numeros: numeros.length,
    variantes: VARIANTES_CERRADAS.length,
    comparaciones,
    coinciden,
    certezaDistinta,
    certezaPorVariante: [...certeza.entries()]
      .map(([variante, casos]) => ({ variante, casos }))
      .sort((a, b) => b.casos - a.casos || (a.variante < b.variante ? -1 : 1)),
    fallos,
    violaciones,
  }
}
