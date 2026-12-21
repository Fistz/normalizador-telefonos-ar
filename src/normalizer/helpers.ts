/**
 * Helpers internos del normalizador.
 *
 * Estas funciones no se exponen en la API pública.
 * Si las necesitás desde otro módulo, importá desde aquí explícitamente.
 */

import { esAvisoDeError, type Aviso, conAvisos } from './avisos.ts'
import { COUNTRY_CODES } from './constants.ts'
import type { Certeza, NormalizeResult } from './types.ts'

// ─── Validación de input ───────────────────────────────────────────────────

/**
 * Saca el interno del final ("int 12", "(interno: 12)", "x 12", "#12"). Un "/", "-" o "," justo
 * antes de la palabra ("4343579 / int 2026") se va con el interno: no separa otro número.
 */
export function removeExtension(s: string): string {
  const patterns = [
    // Después del primero, solo internos cortos (hasta 4 dígitos) separados por "/", "," o "y".
    // El "-" no: "int 12 / 4606-4777" trae otro teléfono, y no tiene que irse con el interno.
    /\s*(?:[/,-]\s*)?\(?\s*(?:int(?:ernos?)?|anexo|ext(?:ension)?|cx|centrex)\s*[.:]?\s*\d+(?:\s*(?:[/,]|y)\s*\d{1,4})*\s*\)?\s*$/i,
    /\s*\*\s*\d+\s*$/,
    /\s*#\s*\d+\s*$/,
    /\s+x\s*\d+\s*$/i,
    // "IN142". Solo en mayúsculas y separado del número.
    /(?:\s+[/,-])?\s+IN\.?\s*\d{1,4}\s*$/,
  ]
  let result = s
  for (const p of patterns) {
    result = result.replace(p, '').trim()
  }
  return result
}

/**
 * Una racha de 3 o más repeticiones del mismo signo de puntuación ("----------", "....") es
 * siempre relleno: ningún formato real repite un separador así. Un solo guión o una sola barra
 * no se tocan (pueden separar partes de un número, o un número del siguiente), así que esto se
 * aplica antes que el resto de las reglas, en vez de pedirle a cada una que tolere basura.
 */
export function quitarRachaDeRelleno(s: string): string {
  return s
    .replace(/([^\w\s])\1{2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Lo que va en la nota: "12", "141/142" o "110 y 140". */
export function textoInterno(sufijo: string): string {
  const lista = sufijo.match(/\d+(?:\s*(?:[/,]|y)\s*\d{1,4})*/i)
  if (!lista) return ''
  return lista[0].replace(/\s+/g, ' ').trim()
}

// ─── Celdas sin teléfono y rellenos ─────────────────────────────────
// Los campos sin teléfono suelen traer rellenos: "0 0", "- -", "sn sn", "0264 9999999".
// Y el campo de característica muchas veces vale "0", "1" o ".", pegado adelante del número.

export const SIN_TELEFONO = 'sin-telefono'

/** Una fila sin teléfono: no es un error ni hay nada que revisar. */
export function sinTelefonoResult(raw: string): NormalizeResult {
  return conAvisos(
    {
      original: raw,
      normalizado: '',
      e164: '',
      indicativo: '',
      localidad: '',
      provincia: '',
      tipo: SIN_TELEFONO,
      certeza: '-',
      error: false,
    },
    [{ codigo: 'sin-telefono' }],
  )
}

/**
 * Saca un relleno de adelante ("0 ", "1 ", ". ", "- ", "00 " delante de otro 0) o un 0 o 1 suelto
 * atrás ("4869929 2", solo si lo anterior tiene 6 a 8 dígitos). Un "1 " suelto nunca es el código
 * de EE.UU.: un +1 de verdad trae "+" o "00".
 */
export function quitarRelleno(s: string): string {
  return s
    .replace(/^\s*(?:(?:0|1|\.|-)\s+|00\s+(?=0))(?=\S)/, '')
    .replace(/^(\s*\d{6,8})\s+[01]\s*$/, '$1')
    .trim()
}

/**
 * Ceros de más adelante ("000 ", "0000 "), una O usada como cero, o un 0 o 1 suelto atrás
 * de un número que ya tiene 10 dígitos o más. El que llama lo usa solo si después el número
 * se lee completo.
 */
export function quitarRellenoExtra(s: string): string {
  let out = s
  if (/[Oo]/.test(out) && !/[^\d\s().+\-Oo]/.test(out)) out = out.replace(/[Oo]/g, '0')
  out = out.replace(/^\s*0{2,}\s+/, '')
  const cola = out.match(/^(.*\d)\s+[01]\s*$/)
  if (cola && (cola[1].match(/\d/g) ?? []).length >= 10) out = cola[1]
  return out.trim()
}

/**
 * La celda no trae un teléfono: no tiene dígitos, todos son iguales, dice "s/n" o "no posee",
 * o es una característica seguida de un relleno (la misma característica, 3 dígitos o menos,
 * todos iguales o cuatro con dos alternados: "02945 000", "380 99999", "3549 9696"), o un grupo que empieza con una
 * característica seguido de 0000 o 9999 ("3704 0000").
 */
export function esSinTelefono(s: string, indicativos: Record<string, unknown>): boolean {
  const sinInterno = removeExtension(s)
  const d = sinInterno.replace(/\D/g, '')
  if (!d) return true
  if (/^(\d)\1*$/.test(d)) return true
  if (/^\s*(s\s*\/?\s*n|no\s+(posee|tiene)|sin\s+tel\S*|x+)\s*$/i.test(s)) return true
  const m = sinInterno.trim().match(/^0?(\d{2,4})\s+(.+)$/)
  if (m && indicativos[m[1]]) {
    const resto = m[2].replace(/\D/g, '')
    if (resto === m[1] || resto.length <= 3 || /^(\d)\1+$/.test(resto)) return true
    // Cuatro dígitos con dos alternados ("3549 9696"): con la característica no llegan a un
    // número, y leídos como uno de 8 del 11 darían un celular de AMBA inventado.
    if (/^(\d\d)\1$/.test(resto)) return true
  }
  // "3704 0000": el primer grupo empieza con una característica (370) y el segundo es 0000 o
  // 9999. Leído de corrido daría un fijo de AMBA inventado.
  const g = sinInterno.trim().match(/^0?(\d{3,4})[\s-]+(0{4,}|9{4,})$/)
  if (g && [3, 4].some((n) => n <= g[1].length && indicativos[g[1].slice(0, n)])) return true
  return false
}

export function isCorrupted(s: string): boolean {
  if (/\d[Ee][+-]\d/.test(s)) return true
  // "1.234567E10": Excel también la escribe sin el signo. Solo con la coma o el punto decimal,
  // para no confundirla con texto como "3E 4".
  if (/^\s*\d[.,]\d+[Ee]\d{1,2}\s*$/.test(s)) return true
  if (/#(REF|VALUE|N\/A|DIV|NULL|NAME|ERROR)/i.test(s)) return true
  return false
}

export function hasMultipleNumbers(s: string): boolean {
  const parts = s.split(/:{2,}|[/;]|\s+y\s+|\s+o\s+/i)
  return parts.filter((p) => (p.match(/\d/g) ?? []).length >= 4).length > 1
}

// ─── Varios números en una celda ────────────────────────────────────

const LETRA = 'a-záéíóúüñ'
const INTERNO = /^(?:int(?:ernos?)?|anexo|ext(?:ension)?)\b/i
// Un "/", "-" o "," seguido de "int", "int.", "interno", "internos", "anexo" o "ext".
const SEPARADOR_DE_INTERNO = new RegExp(
  `\\s*[/,-]\\s*(?=\\(?\\s*(?:int(?:ernos?)?|anexo|ext(?:ension)?)(?![${LETRA}]))`,
  'gi',
)

/**
 * Convierte en "/" lo que separa números con texto: "|", etiquetas con dos puntos ("Guardia:")
 * y etiquetas entre paréntesis sin dígitos ("(SEDE)"). Un interno ("int: 23") no es una
 * etiqueta: queda pegado a su número, también con un "/" antes ("4343579 / int 2026").
 */
export function separarEtiquetas(s: string): string {
  return s
    .replace(SEPARADOR_DE_INTERNO, ' ')
    .replace(new RegExp(`\\s*\\([^()\\d]*[${LETRA}][^()\\d]*\\)\\s*`, 'gi'), ' / ')
    .replace(
      new RegExp(`(^|[\\s/;|])([${LETRA}][${LETRA}. ]*?)\\s*:\\s*`, 'gi'),
      (todo, antes: string, etiqueta: string) => (INTERNO.test(etiqueta) ? todo : `${antes} / `),
    )
    .replace(/\|/g, ' / ')
    .replace(/(\s*\/\s*)+/g, ' / ')
    .replace(/^\s*\/\s*|\s*\/\s*$/g, '')
    .trim()
}

/**
 * "4606-3313 al 99": con 1 a 3 dígitos es lo mismo que "/99". Con 4 ("4595-7654 al 4649") es
 * un rango largo: se exporta el primero y se anota hasta dónde llega.
 */
export function rangoConAl(s: string): { texto: string; hasta?: string } | null {
  const m = s.match(/^(.*\d)\s+al\s+(\d+)\s*$/i)
  if (!m) return null
  if (m[2].length <= 3) return { texto: `${m[1]} / ${m[2]}` }
  if (m[2].length === 4) return { texto: m[1], hasta: m[2] }
  return null
}

/**
 * El número no trae característica: 6 a 8 dígitos, o un 15 seguido de 6 a 8. Se usa para que
 * el 2º número de una celda herede la característica del 1º.
 */
export function sinCaracteristica(parte: string): boolean {
  const d = removeExtension(parte).replace(/\D/g, '')
  if (/^0/.test(d)) return false
  return (d.length >= 6 && d.length <= 8) || (/^15/.test(d) && d.length >= 8 && d.length <= 10)
}

export function expandAbbreviatedSuffixes(s: string): string[] | null {
  const parts = s.trim().split(/\s*[/;]\s*/)
  if (parts.length < 2) return null

  const baseDigitsCount = (parts[0].match(/\d/g) ?? []).length
  if (baseDigitsCount < 6) return null

  type SuffixKind = 'short' | 'long'
  const suffixes: Array<[SuffixKind, string, string]> = []

  for (const p of parts.slice(1)) {
    // Con letras es otra cosa ("/ int 12"), no los últimos dígitos de otro número.
    if (/[a-záéíóú]/i.test(p)) return null
    const digs = p.match(/\d/g) ?? []
    // Con 4 dígitos también son los últimos del número anterior ("4152-3292/3023"): ningún
    // teléfono tiene 4 dígitos. Vale también si empieza con 0 ("/0535", "/0221"): una
    // característica sola, sin número atrás, no es un teléfono.
    // Un "/2026" también se expande: los internos se escriben con "int".
    const sufijoDe4 = digs.length === 4 && baseDigitsCount >= 8
    if ((digs.length >= 1 && digs.length <= 3) || sufijoDe4) {
      suffixes.push(['short', p.trim(), digs.join('')])
    } else if (digs.length >= 4) {
      suffixes.push(['long', p.trim(), digs.join('')])
    } else {
      return null
    }
  }

  if (!suffixes.some(([kind]) => kind === 'short')) return null

  const baseRawDigits = parts[0].replace(/\D/g, '')
  const expanded: string[] = [parts[0].trim()]

  for (const [kind, partStr, sufDigits] of suffixes) {
    if (kind === 'long') {
      expanded.push(partStr)
    } else {
      const n = sufDigits.length
      const newDigits = baseRawDigits.slice(0, -n) + sufDigits
      expanded.push(newDigits)
    }
  }

  return expanded
}

export function allSameDigits(digits: string): boolean {
  return digits.length > 0 && new Set(digits).size === 1
}

export function hasObviousRepetition(digits: string): boolean {
  if (digits.length < 6) return false
  for (let plen = 2; plen <= 4; plen++) {
    const pattern = digits.slice(0, plen)
    const full = pattern.repeat(Math.ceil(digits.length / plen)).slice(0, digits.length)
    if (full === digits && digits.length >= plen * 3) return true
  }
  return false
}

/** El código de país con el que empiezan los dígitos; sin `pais` si no está en la tabla. */
export function identifyCountryCode(digits: string): { prefijo: string; pais?: string } {
  for (const length of [3, 2, 1]) {
    const code = digits.slice(0, length)
    if (COUNTRY_CODES[code]) return { prefijo: code, pais: COUNTRY_CODES[code] }
  }
  return { prefijo: digits.slice(0, 3) }
}

// ─── Constructores de resultado ────────────────────────────────────────────

export function errorResult(raw: string, ...avisos: Aviso[]): NormalizeResult {
  return conAvisos(
    {
      original: raw,
      normalizado: '',
      e164: '',
      indicativo: '',
      localidad: '',
      provincia: '',
      tipo: '',
      certeza: '-',
      error: true,
    },
    avisos,
  )
}

/**
 * Una parte que a su vez trae varios números (un renglón con dos) se abre en uno por
 * número, para que la cuenta y los avisos no queden anidados.
 */
function aplanar(r: NormalizeResult): NormalizeResult[] {
  if (r.avisos[0]?.codigo !== 'varios' || !r.partes) return [r]
  const numeros = r.e164 ? r.e164.split(' | ') : []
  const campo = (valor: string, k: number) => {
    const partes = valor.split(' | ')
    return partes.length === numeros.length ? partes[k] : valor
  }
  // Lo que se le agregó a la celda entera (el interno) queda en el último número.
  const sueltos = r.avisos.slice(1)
  const partes = r.partes
  let k = 0
  return partes.map((parte, n) => {
    const avisos = n === partes.length - 1 ? [...parte.avisos, ...sueltos] : parte.avisos
    const base = { ...r, partes: undefined }
    if (avisos[0] && esAvisoDeError(avisos[0].codigo)) {
      return conAvisos({ ...base, error: true, e164: '', normalizado: '' }, avisos)
    }
    const i = k++
    return conAvisos(
      {
        ...base,
        normalizado: numeros[i] ?? '',
        e164: numeros[i] ?? '',
        indicativo: campo(r.indicativo, i),
        localidad: campo(r.localidad, i),
        provincia: campo(r.provincia, i),
        tipo: campo(r.tipo, i),
        error: false,
      },
      avisos,
    )
  })
}

export function multiResult(raw: string, subResults: NormalizeResult[]): NormalizeResult {
  subResults = subResults.flatMap(aplanar)
  // El mismo número escrito dos veces ("4606-9555  4606-9555") es uno solo: no baja la confianza.
  const vistos = new Set<string>()
  const colapsados = subResults.filter((r) => {
    if (r.error || !r.e164) return true
    if (vistos.has(r.e164)) return false
    vistos.add(r.e164)
    return true
  })
  if (colapsados.length === 1 && !colapsados[0].error) {
    return { ...colapsados[0], original: raw }
  }
  subResults = colapsados

  const ok = subResults.filter((r) => !r.error)

  // Los números van sin repetir, en el orden en que aparecen. Un objeto no sirve para esto: ordena
  // solo las claves que parecen números ("387" antes que "3446").
  function uniq(values: string[]): string {
    return [...new Set(values.filter(Boolean))].join(' | ')
  }

  // Característica, localidad, provincia y tipo van alineados con los números: el segundo valor es
  // el del segundo número. Si todos son iguales, alcanza con uno.
  function alineado(values: string[]): string {
    return new Set(values).size <= 1 ? (values[0] ?? '') : values.join(' | ')
  }

  const certezaRank: Record<Certeza, number> = { Alta: 3, Media: 2, Baja: 1, '-': 0 }
  const certezasOk = ok.map((r) => r.certeza || '-')
  // La certeza es la del número menos seguro. Que la celda tenga varios números no la
  // baja: eso ya la manda a revisión por su cuenta (hay que separarlos antes de importar).
  const menor = (a: Certeza, b: Certeza) => (certezaRank[a] < certezaRank[b] ? a : b)
  let multiCerteza = certezasOk.length > 0 ? certezasOk.reduce(menor) : '-'
  // Si otro número de la celda dio error, la fila va a revisar: ese número se perdería.
  if (ok.length === 1 && subResults.length > 1) multiCerteza = menor(multiCerteza, 'Media')

  const celda = {
    original: raw,
    normalizado: uniq(ok.map((r) => r.normalizado)),
    e164: uniq(ok.map((r) => r.e164)),
    indicativo: alineado(ok.map((r) => r.indicativo)),
    localidad: alineado(ok.map((r) => r.localidad)),
    provincia: alineado(ok.map((r) => r.provincia)),
    tipo: alineado(ok.map((r) => r.tipo)),
    certeza: multiCerteza,
    partes: subResults,
    error: ok.length === 0,
  }
  return conAvisos(celda, [{ codigo: 'varios', cantidad: subResults.length }])
}
