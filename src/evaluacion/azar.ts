/**
 * Azar determinístico para la evaluación.
 *
 * Misma semilla, misma secuencia, en cualquier máquina. No usa Math.random.
 */

/** Muestra de bloques para las invariantes. No se usa en el banco de casos difíciles. */
export const SEMILLA_MUESTRA = 0x0c0a11a5

/** Banco de casos difíciles, abstención y seguridad. Independiente de la muestra. */
export const SEMILLA_BANCO = 0x5eed2026

export function hexSemilla(semilla: number): string {
  return '0x' + (semilla >>> 0).toString(16).padStart(8, '0')
}

/** Mezcla una etiqueta en la semilla para que cada categoría tenga su propia serie. */
export function semillaDe(base: number, etiqueta: string): number {
  let h = base >>> 0
  for (let i = 0; i < etiqueta.length; i++) {
    h = Math.imul(h ^ etiqueta.charCodeAt(i), 0x01000193)
  }
  return h >>> 0
}

/** Generador mulberry32. Cada llamado devuelve un número en [0, 1). */
export function mulberry32(semilla: number): () => number {
  let a = semilla >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function entero(rnd: () => number, n: number): number {
  return Math.floor(rnd() * n)
}

/** Fisher-Yates. El arreglo de entrada no se modifica. */
export function barajar<T>(items: readonly T[], rnd: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = entero(rnd, i + 1)
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

export function digitos(rnd: () => number, n: number, desde = 0): string {
  let s = ''
  for (let i = 0; i < n; i++) s += String(desde + entero(rnd, 10 - desde))
  return s
}
