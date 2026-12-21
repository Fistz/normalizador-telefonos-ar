/**
 * Uniforma ciudad y provincia en datos/enacom_lookup.json.
 *
 * ENACOM publica los nombres sin tildes y con mayúsculas mezcladas ("CORDOBA", "Cordoba").
 * Este script los cruza con la base oficial de localidades de Georef:
 * https://apis.datos.gob.ar/georef/api/v2.0/localidades.csv
 *
 * Solo pone una tilde si la localidad coincide con Georef; si no, deja mayúsculas parejas.
 * La provincia y el nombre de cada característica salen de la tabla oficial, en
 * datos/indicativos-enacom.json. Un pueblo de otra provincia guarda la suya en su bloque.
 * Se puede correr de nuevo: reconoce los nombres ya corregidos.
 *
 *   node scripts/uniformar-lugares.mjs <ruta a localidades.csv>            mide, sin escribir
 *   node scripts/uniformar-lugares.mjs <ruta a localidades.csv> --escribir escribe el JSON
 */

import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  ALIAS,
  clave,
  nombrePrevio,
  provinciaCorta,
  provinciaDePuebloAceptable,
  sinAclaracion,
  tituloPrevio,
} from './lugares-reglas.mjs'

const [, , csvPath, flag] = process.argv
if (!csvPath) {
  console.error('Falta la ruta a localidades.csv de Georef')
  process.exit(1)
}

const jsonPath = fileURLToPath(new URL('../datos/enacom_lookup.json', import.meta.url))
const enacom = JSON.parse(readFileSync(jsonPath, 'utf8'))

// Copia literal de la tabla de ENACOM: característica → [área local, provincia].
const tablaOficial = JSON.parse(
  readFileSync(new URL('../datos/indicativos-enacom.json', import.meta.url), 'utf8'),
)

function parseCsv(text) {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((line) =>
      [...line.matchAll(/"((?:[^"]|"")*)"|([^,]+)|(?<=,)(?=,|$)/g)].map((m) =>
        (m[1] ?? m[2] ?? '').replace(/""/g, '"'),
      ),
    )
  const [head, ...body] = rows
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])))
}

// clave del nombre → provincia → nombre oficial
const oficiales = new Map()
for (const fila of parseCsv(readFileSync(csvPath, 'utf8'))) {
  const provincia = provinciaCorta(fila.provincia_nombre)
  for (const nombre of [fila.nombre, fila.localidad_censal_nombre]) {
    if (!nombre) continue
    const k = clave(nombre)
    if (!oficiales.has(k)) oficiales.set(k, new Map())
    if (!oficiales.get(k).has(provincia)) oficiales.get(k).set(provincia, nombre)
  }
}

// clave de cada palabra → sus grafías en la base oficial. "ORAN" sale de "San Ramón de la Nueva Orán".
const grafiasPorPalabra = new Map()
for (const porProvincia of oficiales.values()) {
  for (const nombre of porProvincia.values()) {
    for (const palabra of nombre.split(/[\s()/,-]+/)) {
      if (palabra.length < 3) continue
      const k = clave(palabra)
      if (!grafiasPorPalabra.has(k)) grafiasPorPalabra.set(k, new Set())
      grafiasPorPalabra.get(k).add(palabra.toLowerCase())
    }
  }
}

/** Pone la tilde de cada palabra si en toda la base oficial esa palabra se escribe de una sola forma. */
const palabrasCorregidas = new Map()
function conTildesOficiales(nombre) {
  return nombre
    .split(' ')
    .map((palabra) => {
      const grafias = grafiasPorPalabra.get(clave(palabra))
      if (grafias?.size !== 1) return palabra
      const [grafia] = grafias
      if (clave(grafia) === grafia.toUpperCase()) return palabra
      palabrasCorregidas.set(palabra.toUpperCase(), grafia)
      return palabra.charAt(0) === palabra.charAt(0).toUpperCase()
        ? grafia.charAt(0).toUpperCase() + grafia.slice(1)
        : grafia
    })
    .join(' ')
}

/**
 * La página de ENACOM publica eñes y diéresis como "?" ("CA?UELAS"). Se recupera la letra solo
 * si en la base oficial hay una única forma que encaje.
 */
const clavesOficiales = [...oficiales.keys()]
const clavesPalabras = [...grafiasPorPalabra.keys()]
function resolverSignos(nombre) {
  if (!nombre.includes('?')) return nombre
  const patron = (s) =>
    new RegExp(
      '^' +
        clave(s)
          .replace(/[.*+()[\]{}^$|\\]/g, '\\$&')
          .replace(/\?/g, '.') +
        '$',
    )
  const completas = clavesOficiales.filter((k) => patron(nombre).test(k))
  if (completas.length === 1) return [...oficiales.get(completas[0]).values()][0]
  return nombre
    .split(' ')
    .map((palabra) => {
      if (!palabra.includes('?')) return palabra
      const candidatas = clavesPalabras.filter((k) => patron(palabra).test(k))
      return candidatas.length === 1
        ? [...grafiasPorPalabra.get(candidatas[0])][0].toUpperCase()
        : palabra
    })
    .join(' ')
}

/** El nombre oficial, o null si no hay coincidencia segura. */
function buscarOficial(nombre, provincia) {
  const alias = ALIAS[`${clave(nombre)}|${provincia}`]
  if (alias) return alias
  const porProvincia = oficiales.get(clave(nombre))
  if (!porProvincia) return null
  if (provincia && porProvincia.has(provincia)) return porProvincia.get(provincia)
  // Si en todo el país se escribe de una sola forma, la tilde es segura aunque la provincia de
  // ENACOM no coincida: la característica puede atender localidades de la provincia vecina.
  const grafias = new Set(porProvincia.values())
  return grafias.size === 1 ? [...grafias][0] : null
}

const estadistica = { oficial: 0, sinCoincidencia: 0, bloquesOficial: 0, bloquesSin: 0 }
const sinCoincidencia = new Map()

function uniformar(nombre, provincia, bloques = 0) {
  if (clave(nombre) === 'AMBA') return 'AMBA'
  const base = resolverSignos(sinAclaracion(nombre))
  const oficial = buscarOficial(base, provincia)
  if (oficial) {
    estadistica.oficial++
    estadistica.bloquesOficial += bloques
    return oficial
  }
  estadistica.sinCoincidencia++
  estadistica.bloquesSin += bloques
  sinCoincidencia.set(base, (sinCoincidencia.get(base) ?? 0) + Math.max(bloques, 1))
  return conTildesOficiales(tituloPrevio(nombrePrevio(base)))
}

// Cada característica toma la provincia y el nombre de su área local oficiales. El nombre es el
// que se muestra cuando un número no coincide con ningún bloque.
const provinciasCorregidas = []
for (const [indicativo, ind] of Object.entries(enacom.ind)) {
  const fila = tablaOficial.indicativos[indicativo]
  if (!fila) throw new Error(`La característica ${indicativo} no está en la tabla oficial`)
  const [area, provinciaEnacom] = fila
  const oficial = provinciaCorta(provinciaEnacom)
  if (ind.prov !== oficial)
    provinciasCorregidas.push(`${indicativo} ${ind.loc}: ${ind.prov || 'vacía'} → ${oficial}`)
  ind.prov = oficial
  ind.loc = uniformar(area, oficial === 'Buenos Aires (AMBA)' ? '' : oficial)
}

for (const bloque of Object.values(enacom.ib)) {
  const ind = enacom.ind[bloque.i]
  const provincia = ind?.prov && ind.prov !== 'Buenos Aires (AMBA)' ? ind.prov : ''
  bloque.l = uniformar(bloque.l, provincia, 1)
}

// Georef puede escribir distinto un mismo nombre según la provincia ("Colan Conhué" y "Colan Conhue").
// Se guarda una sola forma: la que tiene tilde.
const preferidos = new Map()
const conTilde = (s) => s !== s.normalize('NFD').replace(/[̀-ͯ]/g, '')
for (const nombre of [
  ...Object.values(enacom.ind).map((v) => v.loc),
  ...Object.values(enacom.ib).map((v) => v.l),
]) {
  const k = clave(nombre)
  if (!preferidos.has(k) || conTilde(nombre)) preferidos.set(k, nombre)
}
for (const ind of Object.values(enacom.ind)) ind.loc = preferidos.get(clave(ind.loc))
for (const bloque of Object.values(enacom.ib)) bloque.l = preferidos.get(clave(bloque.l))

// Una característica puede atender pueblos de la provincia vecina (Bernasconi, en La Pampa, usa
// la 2925 de Buenos Aires). Si Georef ubica al pueblo en una sola provincia y no es la de la
// característica, el bloque guarda la del pueblo. Si hay dudas, manda la de la característica.
const pueblosEnOtraProvincia = new Map()
for (const bloque of Object.values(enacom.ib)) {
  delete bloque.p
  const provinciaCaracteristica = enacom.ind[bloque.i]?.prov
  if (!provinciaCaracteristica || provinciaCaracteristica === 'Buenos Aires (AMBA)') continue
  const provincias = [...(oficiales.get(clave(bloque.l))?.keys() ?? [])]
  if (provincias.length !== 1 || provincias[0] === provinciaCaracteristica) continue
  // Un homónimo de otra provincia, lejos, no le gana a la de la característica.
  if (!provinciaDePuebloAceptable(provincias[0], provinciaCaracteristica)) continue
  bloque.p = provincias[0]
  const k = `${bloque.l} (${provincias[0]}) en la ${bloque.i}`
  pueblosEnOtraProvincia.set(k, (pueblosEnOtraProvincia.get(k) ?? 0) + 1)
}

const pct = (a, b) => `${((a / (a + b)) * 100).toFixed(1)}%`
console.log({
  ...estadistica,
  porcentajeBloques: pct(estadistica.bloquesOficial, estadistica.bloquesSin),
  provinciasCorregidas: provinciasCorregidas.length,
  pueblosEnOtraProvincia: pueblosEnOtraProvincia.size,
  bloquesConProvinciaDelPueblo: [...pueblosEnOtraProvincia.values()].reduce((a, b) => a + b, 0),
  signosSinResolver: Object.values(enacom.ind)
    .filter((v) => v.loc.includes('?'))
    .map((v) => v.loc),
  nombresSinCoincidencia: sinCoincidencia.size,
  palabrasConTildeOficial: palabrasCorregidas.size,
})
console.log('provincias corregidas:', provinciasCorregidas.slice(0, 40).join(' | '))
console.log(
  'palabras corregidas:',
  [...palabrasCorregidas]
    .map(([, g]) => g)
    .sort()
    .join(', '),
)
console.log(
  'más frecuentes sin coincidencia:',
  [...sinCoincidencia]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40)
    .map(([n, c]) => `${n}:${c}`)
    .join(' | '),
)

if (flag === '--escribir') {
  enacom.meta = {
    // La fecha de la copia la pone generar-numeracion.py; acá se conserva.
    numeracion: enacom.meta.numeracion,
    provincias: { fuente: tablaOficial.fuente, consultado: tablaOficial.consultado },
    lugares: { fuente: 'https://www.argentina.gob.ar/georef', licencia: 'CC BY 4.0' },
  }
  writeFileSync(jsonPath, JSON.stringify(enacom))
  console.log('Escrito', jsonPath)
}
