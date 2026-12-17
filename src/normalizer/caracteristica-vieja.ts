/**
 * Características que cambiaron en 2011 (Res. SC 25/2011, Anexo sustituido por Res. 117/2011).
 *
 * En 18 zonas se acortó la característica y a cada número se le puso un 4 adelante
 * (3783 → 379, el 42-1234 pasa a ser 442-1234). En otras 3 solo cambió la característica
 * (Bell Ville 3534 → 3537, Tartagal 3875 → 3873, San Pedro de Jujuy 3884 → 3888).
 *
 * Si se leen los dígitos todos juntos, un bloque de ENACOM de la característica nueva
 * puede encajar con otro número. Por eso se prueba esta lectura antes, y solo se usa
 * si el número armado se puede exportar.
 */

/** Característica vieja → la de ahora, y si hay que anteponer el 4 al abonado. */
export const VIEJAS: Record<string, { nueva: string; conCuatro: boolean }> = {
  '3783': { nueva: '379', conCuatro: true },
  '3722': { nueva: '362', conCuatro: true },
  '3752': { nueva: '376', conCuatro: true },
  '3717': { nueva: '370', conCuatro: true },
  '2652': { nueva: '266', conCuatro: true },
  '2965': { nueva: '280', conCuatro: true },
  '3833': { nueva: '383', conCuatro: true },
  '3822': { nueva: '380', conCuatro: true },
  '2944': { nueva: '294', conCuatro: true },
  '3461': { nueva: '336', conCuatro: true },
  '2623': { nueva: '263', conCuatro: true },
  '2293': { nueva: '249', conCuatro: true },
  '3732': { nueva: '364', conCuatro: true },
  '2362': { nueva: '236', conCuatro: true },
  '3488': { nueva: '348', conCuatro: true },
  '2627': { nueva: '260', conCuatro: true },
  '2322': { nueva: '230', conCuatro: true },
  '2941': { nueva: '298', conCuatro: true },
  '3534': { nueva: '3537', conCuatro: false },
  '3875': { nueva: '3873', conCuatro: false },
  '3884': { nueva: '3888', conCuatro: false },
}

/** Características nuevas de las 18 zonas en las que el abonado lleva el 4 adelante. */
export const AREAS_CON_CUATRO = new Set(
  Object.values(VIEJAS)
    .filter((v) => v.conCuatro)
    .map((v) => v.nueva),
)

export interface PropuestaVieja {
  /** Cómo se tendría que haber escrito, para volver a leerlo desde cero. */
  digitos: string
  /** La característica nueva: el resultado solo vale si ENACOM la confirma. */
  area: string
}

/**
 * Si el texto trae una característica vieja escrita aparte, o la nueva con el abonado
 * todavía de 6 dígitos (o con el 4 pegado a la característica), devuelve el número
 * como quedó después del cambio. Si no, null: se lee por el camino de siempre.
 *
 * En las 18 zonas, la característica nueva con 6 dígitos también es un número de ahora
 * al que le falta el último. Si esos 9 dígitos ya caen en un bloque, no se le pone el 4:
 * saldría otro teléfono. Si no caen en ninguno, la lectura de la Res. 25/2011 es la única
 * que ENACOM puede confirmar. La característica vieja de 4 dígitos, escrita aparte, no
 * pasa por ese filtro.
 *
 * El 4 va adelante del abonado. En un celular, después del 15: 02627 15-71-3939 →
 * 0260 15-471-3939. Si el abonado ya tiene los 7 dígitos nuevos, solo cambia la
 * característica. En Bell Ville, Tartagal y San Pedro de Jujuy no se agrega el 4.
 */
export function caracteristicaVieja(
  sinInterno: string,
  indicativos: Record<string, unknown>,
  bloques: Record<string, unknown> = {},
): PropuestaVieja | null {
  const { texto, nueve } = sinCodigoDePais(sinInterno)
  const separado = separarEscrita(texto)
  if (!separado) return null
  const { area } = separado
  // El 9 de celular se conserva como 15, que es como se escribe en formato nacional.
  const resto = nueve && !separado.resto.startsWith('15') ? `15${separado.resto}` : separado.resto

  const vieja = VIEJAS[area]
  if (vieja) {
    const digitos = armar(vieja.nueva, resto, vieja.conCuatro, false)
    return digitos ? { digitos, area: vieja.nueva } : null
  }

  // "0230 13-6565": ya escribieron la característica nueva, pero el abonado sigue en 6.
  // "0230 400123" es otra cosa: esos 9 dígitos ya son un bloque de ahora, cortado.
  if (AREAS_CON_CUATRO.has(area)) {
    if (abonadoCortoEnBloque(area, resto, bloques)) return null
    const digitos = armar(area, resto, true, true)
    return digitos ? { digitos, area } : null
  }

  // "3624 194818" o "3704 15130505": la nueva, con el 4 pegado, y el abonado de 6.
  if (
    area.length === 4 &&
    area[3] === '4' &&
    AREAS_CON_CUATRO.has(area.slice(0, 3)) &&
    !indicativos[area]
  ) {
    const base = area.slice(0, 3)
    const digitos = armar(base, resto, true, true)
    return digitos ? { digitos, area: base } : null
  }

  return null
}

/**
 * "03783191404": la característica vieja pegada al abonado, sin espacio ni guion. Devuelve el
 * mismo número con la característica aparte ("03783 191404") para leerlo con
 * `caracteristicaVieja`. Solo se llama si los dígitos juntos no se leyeron: si forman un número
 * de un bloque vigente ("03875307000" es Salta, 387), ese número gana.
 */
export function viejaPegada(sinInterno: string): string | null {
  const t = sinInterno.trim()
  if (!/^[\d\s().-]+$/.test(t)) return null
  const m = t.replace(/\D/g, '').match(/^0?(\d{4})((?:15)?\d{6})$/)
  if (!m || !VIEJAS[m[1]]) return null
  return `0${m[1]} ${m[2]}`
}

/**
 * "+54 9 2362 ...", "54 2362 ..." y "0054 2362 ...". El código de país tiene que estar
 * separado de la característica: todo pegado no se sabe dónde termina cada parte.
 */
function sinCodigoDePais(t: string): { texto: string; nueve: boolean } {
  const m = t.trim().match(/^(?:\+\s*|00)?54(?!\d{3})[\s.-]*(9[\s.-]+)?(.*)$/)
  return m ? { texto: m[2], nueve: !!m[1] } : { texto: t, nueve: false }
}

/** Característica escrita aparte del abonado. Con "/" o "y" hay más de un número. */
function separarEscrita(texto: string): { area: string; resto: string } | null {
  const t = texto.trim()
  if (!t || /[/;]|\s+y\s+|\s+o\s+/i.test(t)) return null
  const m = t.match(/^\(?0?(\d{3,4})\)?[\s.-]+(\d[\d\s().-]*)$/)
  if (!m) return null
  const resto = m[2].replace(/\D/g, '')
  if (!resto) return null
  return { area: m[1], resto }
}

/**
 * Característica nueva + 6 dígitos que ya son el principio de un bloque asignado.
 * Falta un dígito del número de ahora: no hay que anteponer el 4.
 */
function abonadoCortoEnBloque(
  area: string,
  resto: string,
  bloques: Record<string, unknown>,
): boolean {
  const partes = partir(resto)
  if (!partes || partes.local.length !== 6) return false
  const nueve = area + partes.local
  return [8, 7, 6].some((n) => !!bloques[nueve.slice(0, n)])
}

function partir(resto: string): { movil: boolean; local: string } | null {
  if (resto.startsWith('15')) {
    const local = resto.slice(2)
    if (local.length !== 6 && local.length !== 7) return null
    return { movil: true, local }
  }
  if (resto.length !== 6 && resto.length !== 7) return null
  return { movil: false, local: resto }
}

/**
 * Arma "0" + característica + abonado. `soloSiCorto` es la característica que ya es la
 * nueva: con 7 dígitos el número ya está bien y no se toca.
 */
function armar(
  area: string,
  resto: string,
  conCuatro: boolean,
  soloSiCorto: boolean,
): string | null {
  const partes = partir(resto)
  if (!partes) return null
  const { movil, local } = partes
  if (local.length === 7 && (soloSiCorto || !conCuatro)) return null
  const subscriber = conCuatro && local.length === 6 ? `4${local}` : local
  const cuerpo = movil ? `15${subscriber}` : subscriber
  return `0${area} ${cuerpo}`
}
