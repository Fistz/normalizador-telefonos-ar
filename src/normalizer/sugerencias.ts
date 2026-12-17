/**
 * S1 y S2: un número propuesto para revisar, nunca un resultado exportable.
 *
 * S1 propone la característica si la fila trae una localidad y ENACOM tiene un solo bloque
 * de esa localidad que encaja. Si no hay columna de localidad, también se prueba con la
 * provincia (columna propia, o la que se puede leer de una dirección con comas): solo
 * sirve si esa provincia tiene una única característica posible para ese largo de número.
 * S2 propone el 4 que se agregó en 1999, solo si el número armado cae en un bloque fijo.
 */

import { tieneAviso, type Aviso } from './avisos.ts'
import { AREAS_CON_CUATRO } from './caracteristica-vieja.ts'
import type { IndEntry, IndbloqEntry, NormalizeResult } from './types.ts'

export interface Sugerencia {
  e164: string
  aviso: Aviso
}

const areasPorLocalidad = new WeakMap<object, Map<string, string[]>>()

function claveLugar(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toUpperCase()
}

function bloqueDe(
  nacional: string,
  indbloqData: Record<string, IndbloqEntry>,
): IndbloqEntry | null {
  for (const n of [8, 7, 6]) {
    const bloque = indbloqData[nacional.slice(0, n)]
    if (bloque) return bloque
  }
  return null
}

function areasDe(localidad: string, indbloqData: Record<string, IndbloqEntry>): string[] {
  let indice = areasPorLocalidad.get(indbloqData)
  if (!indice) {
    indice = new Map()
    for (const bloque of Object.values(indbloqData)) {
      const k = claveLugar(bloque.localidad)
      const lista = indice.get(k)
      if (!lista) indice.set(k, [bloque.indicativo])
      else if (!lista.includes(bloque.indicativo)) lista.push(bloque.indicativo)
    }
    areasPorLocalidad.set(indbloqData, indice)
  }
  return indice.get(claveLugar(localidad)) ?? []
}

/** 011 + 7 dígitos, o característica de 3 + 6, de antes de que se agregara el 4. Solo bloque fijo. */
function sinElCuatro(
  digitos: string,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): Sugerencia | null {
  let nacional = ''
  if (digitos.length === 9 && digitos.startsWith('11') && /^[2-9]/.test(digitos[2] ?? '')) {
    nacional = `114${digitos.slice(2)}`
  } else if (
    digitos.length === 9 &&
    indLookup[digitos.slice(0, 3)] &&
    /^[2-9]/.test(digitos[3] ?? '')
  ) {
    const area = digitos.slice(0, 3)
    // En las 18 zonas, si el número corto ya cae en un bloque es uno de ahora al que
    // le falta un dígito. Proponer el 4 armaría otro teléfono. La migración que sí se
    // puede confirmar la hace la regla de la característica vieja, y exporta.
    if (AREAS_CON_CUATRO.has(area) && bloqueDe(digitos, indbloqData)) return null
    nacional = `${area}4${digitos.slice(3)}`
  }
  if (nacional.length !== 10) return null
  const bloque = bloqueDe(nacional, indbloqData)
  if (!bloque || bloque.tipo !== 'FIJO' || !nacional.startsWith(bloque.indicativo)) return null
  return {
    e164: `+54${nacional}`,
    aviso: { codigo: 'sugerencia-cuatro', numero: `+54${nacional}` },
  }
}

function porLocalidad(
  digitos: string,
  localidad: string,
  indbloqData: Record<string, IndbloqEntry>,
): Sugerencia | null {
  const candidatos = new Map<string, string>()
  for (const area of areasDe(localidad, indbloqData)) {
    const abonado = 10 - area.length
    let local = digitos
    if (local.startsWith('15') && local.length === abonado + 2) local = local.slice(2)
    if (local.length !== abonado || /^[01]/.test(local)) continue
    const nacional = area + local
    const bloque = bloqueDe(nacional, indbloqData)
    if (
      !bloque ||
      bloque.indicativo !== area ||
      claveLugar(bloque.localidad) !== claveLugar(localidad)
    ) {
      continue
    }
    const e164 = `${bloque.tipo === 'CEL' ? '+549' : '+54'}${nacional}`
    candidatos.set(e164, area)
  }
  if (candidatos.size !== 1) return null
  const [e164, area] = [...candidatos.entries()][0]
  return {
    e164,
    aviso: { codigo: 'sugerencia-localidad', caracteristica: area, numero: e164 },
  }
}

const areasPorProvincia = new WeakMap<object, Map<string, string[]>>()

function areasDeProvincia(provincia: string, indLookup: Record<string, IndEntry>): string[] {
  let indice = areasPorProvincia.get(indLookup)
  if (!indice) {
    indice = new Map()
    for (const [area, entry] of Object.entries(indLookup)) {
      const k = claveLugar(entry.provincia)
      const lista = indice.get(k)
      if (!lista) indice.set(k, [area])
      else if (!lista.includes(area)) lista.push(area)
    }
    areasPorProvincia.set(indLookup, indice)
  }
  return indice.get(claveLugar(provincia)) ?? []
}

/**
 * Como `porLocalidad`, pero con la provincia: sin una localidad puntual, solo sirve si esa
 * provincia tiene una única característica posible para el largo del número que llegó.
 */
function porProvincia(
  digitos: string,
  provincia: string,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): Sugerencia | null {
  const candidatos = new Map<string, string>()
  for (const area of areasDeProvincia(provincia, indLookup)) {
    const abonado = 10 - area.length
    let local = digitos
    if (local.startsWith('15') && local.length === abonado + 2) local = local.slice(2)
    if (local.length !== abonado || /^[01]/.test(local)) continue
    const nacional = area + local
    const bloque = bloqueDe(nacional, indbloqData)
    if (!bloque || bloque.indicativo !== area) continue
    const provinciaDelBloque = bloque.provincia ?? indLookup[area]?.provincia ?? ''
    if (claveLugar(provinciaDelBloque) !== claveLugar(provincia)) continue
    const e164 = `${bloque.tipo === 'CEL' ? '+549' : '+54'}${nacional}`
    candidatos.set(e164, area)
  }
  if (candidatos.size !== 1) return null
  const [e164, area] = [...candidatos.entries()][0]
  return {
    e164,
    aviso: { codigo: 'sugerencia-provincia', caracteristica: area, numero: e164 },
  }
}

/**
 * Ciudad y provincia que se pueden leer de una dirección con comas, como
 * "Av. Callao 123, Rosario, Santa Fe": son los últimos dos tramos. Sin comas no hay forma
 * confiable de separar la calle de la ciudad, así que no se arriesga nada.
 */
function lugarDeDireccion(direccion: string): { ciudad?: string; provincia?: string } {
  const partes = direccion
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
  if (partes.length < 2) return {}
  return { ciudad: partes[partes.length - 2], provincia: partes[partes.length - 1] }
}

/**
 * La sugerencia, o null. `fallido` es el resultado que no se pudo leer: S1 solo cuando falta
 * la característica, S2 solo cuando el número viejo no se reconoce.
 *
 * Para S1 se prueba, en orden, la columna de localidad, la ciudad y la provincia que se
 * puedan leer de una dirección, y por último la columna de provincia: la primera que arme
 * un número único gana.
 */
export function sugerirNumero(
  raw: string,
  fallido: Pick<NormalizeResult, 'avisos' | 'partes'>,
  localidadFila: string | undefined,
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
  provinciaFila?: string,
  direccionFila?: string,
): Sugerencia | null {
  const digitos = raw.replace(/\D/g, '').replace(/^0/, '')
  if (tieneAviso(fallido, 'falta-caracteristica')) {
    const localidad = localidadFila?.trim()
    if (localidad) {
      const porLoc = porLocalidad(digitos, localidad, indbloqData)
      if (porLoc) return porLoc
    }
    const deDireccion = direccionFila ? lugarDeDireccion(direccionFila) : {}
    if (deDireccion.ciudad) {
      const porLoc = porLocalidad(digitos, deDireccion.ciudad, indbloqData)
      if (porLoc) return porLoc
    }
    const provincia = provinciaFila?.trim() || deDireccion.provincia
    return provincia ? porProvincia(digitos, provincia, indLookup, indbloqData) : null
  }
  if (tieneAviso(fallido, 'indicativo-no-reconocido')) {
    return sinElCuatro(digitos, indLookup, indbloqData)
  }
  return null
}
