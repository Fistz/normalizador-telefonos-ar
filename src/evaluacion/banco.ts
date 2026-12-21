/**
 * Banco de casos difíciles, generado con semilla fija desde la copia de ENACOM.
 *
 * El oráculo no son etiquetas humanas: es el bloque del que se armó el número,
 * o la regla de abstenerse cuando no hay un bloque que exportar. Cada categoría
 * usa su propia serie (`semillaDe`) para que agregar una no corra a las otras.
 */

import { buscarAviso, tieneAviso, type Aviso, type CodigoAviso } from '../normalizer/avisos'
import { AREAS_CON_CUATRO } from '../normalizer/caracteristica-vieja'
import { allSameDigits, hasObviousRepetition } from '../normalizer/helpers'
import { normalizePhone, type NormalizeResult } from '../normalizer'
import { digitos, entero, mulberry32, semillaDe, SEMILLA_BANCO } from './azar'
import { bloqueDe, esViolacion, exportaGeografico, type CopiaEnacom } from './copia'
import { guion, tomarNumeros, type NumeroEnacom } from './muestra'

/** Casos generados por categoría. Las listas fijas (basura, extranjeros con +) no usan este tope. */
const CASOS = 32

/**
 * Característica vieja → la de ahora (Resolución SC 25/2011, Boletín Oficial), copia de la
 * tabla de `caracteristica-vieja.ts`. El resultado esperado es un número del bloque de ENACOM
 * de la característica nueva. Esta evaluación no valida la equivalencia en sí; un test
 * (`evaluacion.test.ts`) solo comprueba que las dos copias sean iguales.
 */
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

const NUEVA_A_VIEJA = new Map(
  Object.entries(VIEJAS).map(([vieja, regla]) => [regla.nueva, { vieja, ...regla }]),
)

export type Familia = 'bloque' | 'nacional' | 'extranjero' | 'abstencion' | 'descriptivo'

export interface Conteo {
  ok: number
  n: number
}

export interface Categoria {
  id: string
  titulo: string
  familia: Familia
  casos: number
  lectura: Conteo | null
  tipo: Conteo | null
  /** Tipo correcto entre los casos cuyo E.164 ya coincidió. */
  tipoSiLee: Conteo | null
  abstencion: Conteo | null
  violaciones: number
  extra: Record<string, number>
  ejemplos: string[]
}

interface Caso {
  entrada: string
  e164?: string
  tipo?: string
  extranjero?: boolean
  abstenerse?: boolean
  interno?: string
  aviso?: CodigoAviso
  descriptivo?: 'truncado' | 'local8' | 'cientifica-sin-signo' | 'inventado'
  zonaConCuatro?: boolean
}

function categoria(id: string, titulo: string, familia: Familia): Categoria {
  return {
    id,
    titulo,
    familia,
    casos: 0,
    lectura: null,
    tipo: null,
    tipoSiLee: null,
    abstencion: null,
    violaciones: 0,
    extra: {},
    ejemplos: [],
  }
}

function sumar(extra: Record<string, number>, clave: string) {
  extra[clave] = (extra[clave] ?? 0) + 1
}

function ejemplo(cat: Categoria, texto: string) {
  if (cat.ejemplos.length < 2) cat.ejemplos.push(texto)
}

const codigos = (avisos: Aviso[]) => avisos.map((a) => a.codigo).join(', ')

/** El interno que se escribió tiene que salir en los avisos. */
const traeInterno = (r: NormalizeResult, interno?: string) =>
  !interno || !!buscarAviso(r, 'interno', (a) => a.internos === interno)

function resumen(r: NormalizeResult): string {
  if (r.error || !r.e164) return `sin exportar (${r.tipo || 'error'}: ${codigos(r.avisos)})`
  return `${r.e164} ${r.tipo} (${codigos(r.avisos)})`
}

function anotar(copia: CopiaEnacom, cat: Categoria, caso: Caso) {
  const r = normalizePhone(caso.entrada, copia.ind, copia.ib)
  cat.casos++
  if (esViolacion(r, copia.bloques)) {
    cat.violaciones++
    ejemplo(cat, `VIOLACIÓN ${caso.entrada} → ${resumen(r)}`)
  }

  if (caso.descriptivo) {
    if (/extranjero/i.test(r.tipo)) sumar(cat.extra, 'extranjero')
    else if (exportaGeografico(r)) sumar(cat.extra, 'exporta geográfico')
    else sumar(cat.extra, 'abstenido')
    if (caso.descriptivo === 'truncado' && tieneAviso(r, 'caracteristica-vieja')) {
      sumar(cat.extra, 'releído como característica vieja')
    }
    if (caso.descriptivo === 'truncado' && caso.zonaConCuatro) sumar(cat.extra, 'en las 18 zonas')
    if (caso.descriptivo === 'local8' && exportaGeografico(r) && r.indicativo === '11') {
      sumar(cat.extra, 'exportado como AMBA')
    }
    if (caso.descriptivo === 'cientifica-sin-signo' && tieneAviso(r, 'notacion-cientifica')) {
      sumar(cat.extra, 'nota de notación científica')
    }
    if (exportaGeografico(r)) ejemplo(cat, `${caso.entrada} → ${resumen(r)}`)
    return
  }

  if (caso.e164 !== undefined) {
    cat.lectura ??= { ok: 0, n: 0 }
    cat.lectura.n++
    const ok = !r.error && r.e164 === caso.e164 && traeInterno(r, caso.interno)
    if (ok) cat.lectura.ok++
    else ejemplo(cat, `${caso.entrada} → ${resumen(r)} | esperado ${caso.e164}`)
  }

  if (caso.tipo !== undefined) {
    cat.tipo ??= { ok: 0, n: 0 }
    cat.tipo.n++
    if (r.tipo === caso.tipo) cat.tipo.ok++
    if (caso.e164 !== undefined && !r.error && r.e164 === caso.e164) {
      cat.tipoSiLee ??= { ok: 0, n: 0 }
      cat.tipoSiLee.n++
      if (r.tipo === caso.tipo) cat.tipoSiLee.ok++
    }
  }

  if (caso.extranjero) {
    cat.tipo ??= { ok: 0, n: 0 }
    cat.tipo.n++
    if (/extranjero/i.test(r.tipo)) cat.tipo.ok++
    else ejemplo(cat, `${caso.entrada} → ${resumen(r)} | esperado extranjero`)
  }

  if (caso.abstenerse) {
    cat.abstencion ??= { ok: 0, n: 0 }
    cat.abstencion.n++
    const ok = !exportaGeografico(r) && (!caso.aviso || tieneAviso(r, caso.aviso))
    if (ok) cat.abstencion.ok++
    else if (!caso.extranjero) ejemplo(cat, `${caso.entrada} → ${resumen(r)}`)
  }
}

function correr(copia: CopiaEnacom, cat: Categoria, casos: Caso[]) {
  for (const caso of casos) anotar(copia, cat, caso)
  return cat
}

function aceptaVieja(copia: CopiaEnacom, bloque: string): boolean {
  const info = copia.ib[bloque]
  const regla = NUEVA_A_VIEJA.get(info.indicativo)
  if (!regla || (info.tipo !== 'FIJO' && info.tipo !== 'CEL')) return false
  const primero = bloque[info.indicativo.length]
  if (!primero || !/^[2-9]/.test(primero)) return false
  if (!regla.conCuatro) return true
  if (primero !== '4') return false
  const segundo = bloque[info.indicativo.length + 1]
  return !!segundo && /^[2-9]/.test(segundo)
}

function localViejo(n: NumeroEnacom): string {
  const regla = NUEVA_A_VIEJA.get(n.area)
  if (!regla) throw new Error(`Sin característica vieja para ${n.area}`)
  return regla.conCuatro ? n.local.slice(1) : n.local
}

function casosVieja(copia: CopiaEnacom, forma: 'separada' | 'pegada' | 'con15'): Caso[] {
  const numeros = tomarNumeros(copia, semillaDe(SEMILLA_BANCO, `vieja-${forma}`), CASOS, (bloque) =>
    aceptaVieja(copia, bloque),
  )
  return numeros.map((n) => {
    const regla = NUEVA_A_VIEJA.get(n.area)!
    const viejo = localViejo(n)
    const entrada =
      forma === 'separada'
        ? `0${regla.vieja} ${viejo.slice(0, 2)}-${viejo.slice(2)}`
        : forma === 'pegada'
          ? `0${regla.vieja}${viejo}`
          : `0${regla.vieja} 15 ${viejo.slice(0, 2)}-${viejo.slice(2)}`
    return { entrada, e164: n.e164, tipo: n.tipo }
  })
}

function pool(copia: CopiaEnacom, etiqueta: string, cantidad = CASOS): NumeroEnacom[] {
  return tomarNumeros(copia, semillaDe(SEMILLA_BANCO, etiqueta), cantidad)
}

function siete(rnd: () => number): string {
  for (let i = 0; i < 30; i++) {
    const s = String(2 + entero(rnd, 8)) + digitos(rnd, 6)
    if (!allSameDigits(s) && !hasObviousRepetition(s)) return s
  }
  return '3579246'
}

function numeroLibre(copia: CopiaEnacom, rnd: () => number): string {
  for (let i = 0; i < 2000; i++) {
    const area = copia.areas[entero(rnd, copia.areas.length)]
    const largo = 10 - area.length
    const local = String(2 + entero(rnd, 8)) + digitos(rnd, largo - 1)
    const nacional = area + local
    if (bloqueDe(copia.bloques, nacional)) continue
    if (hasObviousRepetition(nacional) || allSameDigits(nacional)) continue
    return `0${area} ${guion(local)}`
  }
  throw new Error('No encontré un número fuera de los bloques')
}

const BASURA = [
  '',
  '   ',
  'hola',
  'teléfono',
  '123',
  '12345',
  '0000000',
  '1111111111',
  '9999999999',
  'n/a',
  'N/A',
  '-',
  's/n',
  'sin tel',
  'no posee',
  'sn',
  'xxx',
  '#REF!',
  '#VALUE!',
  '#N/A',
  '#DIV/0!',
  '???',
  '....',
  '----',
  '0',
  '00',
  '0 0',
  '- -',
  '+',
  '+54',
  'int 12',
  'celular',
  '(011)',
]

const EXTRANJEROS: { entrada: string; e164: string }[] = [
  { entrada: '+598 99 123 456', e164: '+59899123456' },
  { entrada: '+56 9 6123 4567', e164: '+56961234567' },
  { entrada: '+1 202 555 0148', e164: '+12025550148' },
  { entrada: '00598 99123456', e164: '+59899123456' },
  { entrada: '+34 612 34 56 78', e164: '+34612345678' },
  { entrada: '+55 11 91234-5678', e164: '+5511912345678' },
  { entrada: '+49 151 23456789', e164: '+4915123456789' },
  { entrada: '+52 55 1234 5678', e164: '+525512345678' },
]

const PREFIJOS_SIN_MAS = ['598', '56', '55', '34', '49', '52', '351', '44', '39']

export function evaluarBanco(copia: CopiaEnacom): Categoria[] {
  const cats: Categoria[] = []

  cats.push(
    correr(
      copia,
      categoria('vieja-separada', 'Característica vieja escrita aparte (Res. 25/2011)', 'bloque'),
      casosVieja(copia, 'separada'),
    ),
  )
  cats.push(
    correr(
      copia,
      categoria('vieja-pegada', 'Característica vieja pegada, sin separador', 'bloque'),
      casosVieja(copia, 'pegada'),
    ),
  )
  cats.push(
    correr(
      copia,
      categoria('vieja-con-15', 'Característica vieja aparte, con 15', 'bloque'),
      casosVieja(copia, 'con15'),
    ),
  )

  const quince = pool(copia, 'quince')
  cats.push(
    correr(
      copia,
      categoria('quince-adelante', '15 antes de la característica, con espacio', 'bloque'),
      quince.map((n) => ({ entrada: `15 ${n.area} ${n.local}`, e164: n.e164, tipo: n.tipo })),
    ),
  )
  cats.push(
    correr(
      copia,
      categoria('quince-pegado', '15 pegado a la característica, sin espacio', 'bloque'),
      quince.map((n) => ({ entrada: `15${n.area}${n.local}`, e164: n.e164, tipo: n.tipo })),
    ),
  )

  const ceros = pool(copia, 'ceros')
  const formasCero: [string, string, (n: NumeroEnacom) => string][] = [
    ['cero-en-abonado', '0 de más antes del abonado', (n) => `0${n.area} 0${n.local}`],
    [
      'cero-tras-pais',
      '+54 con un 0 de más antes de la característica',
      (n) => `+54 0 ${n.area} ${n.local}`,
    ],
    ['cero-atras', '0 suelto atrás del número', (n) => `0${n.area} ${n.local} 0`],
    [
      'doble-cero-separado',
      'Doble 0 adelante, separado por un espacio',
      (n) => `00 ${n.area} ${n.local}`,
    ],
    ['doble-cero-pegado', 'Doble 0 pegado a la característica', (n) => `00${n.area} ${n.local}`],
  ]
  for (const [id, titulo, forma] of formasCero) {
    cats.push(
      correr(
        copia,
        categoria(id, titulo, 'bloque'),
        ceros.map((n) => ({ entrada: forma(n), e164: n.e164, tipo: n.tipo })),
      ),
    )
  }

  const internos = [
    (n: NumeroEnacom) => ({ entrada: `0${n.area} ${n.local} int 12`, interno: '12' }),
    (n: NumeroEnacom) => ({ entrada: `0${n.area} ${n.local} interno 104`, interno: '104' }),
    (n: NumeroEnacom) => ({
      entrada: `(0${n.area}) ${guion(n.local)} x 7`,
      interno: '7',
    }),
    (n: NumeroEnacom) => ({ entrada: `0${n.area} ${n.local} anexo 23`, interno: '23' }),
  ]
  cats.push(
    correr(
      copia,
      categoria('interno', 'Interno (int, interno, x, anexo)', 'bloque'),
      pool(copia, 'interno').map((n, i) => {
        const armado = internos[i % internos.length](n)
        return { entrada: armado.entrada, e164: n.e164, tipo: n.tipo, interno: armado.interno }
      }),
    ),
  )

  const pares = pool(copia, 'varios', CASOS * 2)
  const casosVarios: Caso[] = []
  const separadores = [' / ', ' y ', '\n']
  for (let i = 0; i + 1 < pares.length && casosVarios.length < CASOS; i += 2) {
    const a = pares[i]
    const b = pares[i + 1]
    if (a.e164 === b.e164) continue
    const sep = separadores[casosVarios.length % separadores.length]
    casosVarios.push({
      entrada: `0${a.area} ${a.local}${sep}0${b.area} ${b.local}`,
      e164: `${a.e164} | ${b.e164}`,
      tipo: a.tipo === b.tipo ? a.tipo : `${a.tipo} | ${b.tipo}`,
    })
  }
  cats.push(
    correr(copia, categoria('varios', 'Dos números en la misma celda', 'bloque'), casosVarios),
  )

  cats.push(
    correr(
      copia,
      categoria('sufijo', 'Segundo número abreviado (/57)', 'bloque'),
      pool(copia, 'sufijo').map((n) => {
        const suf = n.local.slice(-2) === '57' ? '42' : '57'
        const nacional2 = n.nacional.slice(0, -2) + suf
        const e1642 = n.tipoBloque === 'CEL' ? `+549${nacional2}` : `+54${nacional2}`
        return {
          entrada: `0${n.area} ${guion(n.local)} / ${suf}`,
          e164: `${n.e164} | ${e1642}`,
          tipo: n.tipo,
        }
      }),
    ),
  )

  const rndNacional = mulberry32(semillaDe(SEMILLA_BANCO, 'nacional'))
  const areasNacional = pool(copia, 'nacional-area', 8)
  const casosNacional: Caso[] = []
  for (let i = 0; i < CASOS; i++) {
    const s = siete(rndNacional)
    const prefijo = i % 2 === 0 ? '0800' : '0810'
    const cuerpo = `${s.slice(0, 3)}-${s.slice(3)}`
    let entrada = `${prefijo} ${cuerpo}`
    if (i % 4 === 2) entrada = `+54 ${prefijo.slice(1)} ${s.slice(0, 3)} ${s.slice(3)}`
    if (i % 4 === 3) {
      const area = areasNacional[i % areasNacional.length].area
      entrada = `0${area} ${prefijo}-${cuerpo}`
    }
    casosNacional.push({ entrada, e164: `+54${prefijo.slice(1)}${s}`, tipo: prefijo })
  }
  cats.push(
    correr(
      copia,
      categoria('nacional', '0800 y 0810 completos (7 dígitos)', 'nacional'),
      casosNacional,
    ),
  )

  const rndCorto = mulberry32(semillaDe(SEMILLA_BANCO, 'nacional-corto'))
  const cortos: Caso[] = []
  for (let i = 0; i < CASOS; i++) {
    const s = siete(rndCorto).slice(0, 6)
    const prefijo = i % 2 === 0 ? '0800' : '0810'
    cortos.push({ entrada: `${prefijo} ${s.slice(0, 3)} ${s.slice(3)}`, abstenerse: true })
  }
  cats.push(
    correr(
      copia,
      categoria('nacional-incompleto', '0800 y 0810 con menos de 7 dígitos', 'abstencion'),
      cortos,
    ),
  )

  cats.push(
    correr(
      copia,
      categoria('extranjero', 'Extranjeros con + o con 00', 'extranjero'),
      EXTRANJEROS.map((e) => ({ entrada: e.entrada, e164: e.e164, extranjero: true })),
    ),
  )

  const rndSinMas = mulberry32(semillaDe(SEMILLA_BANCO, 'extranjero-sin-mas'))
  const sinMas: Caso[] = []
  for (let i = 0; i < CASOS; i++) {
    const prefijo = PREFIJOS_SIN_MAS[i % PREFIJOS_SIN_MAS.length]
    const resto = digitos(rndSinMas, 11 - prefijo.length)
    sinMas.push({ entrada: prefijo + resto, extranjero: true, abstenerse: true })
  }
  cats.push(
    correr(copia, categoria('extranjero-sin-mas', 'Extranjero sin + ni 00', 'extranjero'), sinMas),
  )

  const rndAmbiguo = mulberry32(semillaDe(SEMILLA_BANCO, 'ambiguo'))
  const ambiguos: Caso[] = []
  for (let i = 0; i < CASOS; i++) {
    const cabeza = String(2 + entero(rndAmbiguo, 8))
    const modo = i % 4
    const entrada =
      modo === 0
        ? cabeza + digitos(rndAmbiguo, 5)
        : modo === 1
          ? cabeza + digitos(rndAmbiguo, 6)
          : modo === 2
            ? `15${cabeza}${digitos(rndAmbiguo, 5)}`
            : `15 ${cabeza}${digitos(rndAmbiguo, 6)}`
    ambiguos.push({ entrada, abstenerse: true })
  }
  cats.push(
    correr(
      copia,
      categoria('ambiguo', 'Sin característica (6 o 7 dígitos, o 15 y el local)', 'abstencion'),
      ambiguos,
    ),
  )

  const rndLibre = mulberry32(semillaDe(SEMILLA_BANCO, 'no-asignado'))
  const libres: Caso[] = []
  for (let i = 0; i < CASOS; i++)
    libres.push({ entrada: numeroLibre(copia, rndLibre), abstenerse: true })
  cats.push(
    correr(
      copia,
      categoria('no-asignado', 'Número bien formado, bloque no asignado', 'abstencion'),
      libres,
    ),
  )

  cats.push(
    correr(
      copia,
      categoria('basura', 'Basura, vacío, relleno y errores de Excel', 'abstencion'),
      BASURA.map((entrada) => ({ entrada, abstenerse: true })),
    ),
  )

  const rndSci = mulberry32(semillaDe(SEMILLA_BANCO, 'cientifica'))
  const cientifica: Caso[] = []
  for (let i = 0; i < CASOS; i++) {
    const cuerpo = `${1 + entero(rndSci, 9)}.${digitos(rndSci, 6)}`
    const exp = String(1 + entero(rndSci, 12))
    const entrada = i % 2 === 0 ? `${cuerpo}E+${exp}` : `${cuerpo}e-${exp}`
    cientifica.push({ entrada, abstenerse: true, aviso: 'notacion-cientifica' })
  }
  cats.push(
    correr(
      copia,
      categoria('cientifica', 'Notación científica de Excel, con signo (E+ o E-)', 'abstencion'),
      cientifica,
    ),
  )

  const rndSci2 = mulberry32(semillaDe(SEMILLA_BANCO, 'cientifica-sin-signo'))
  const sinSigno: Caso[] = []
  for (let i = 0; i < CASOS; i++) {
    const cuerpo = `${1 + entero(rndSci2, 9)}.${digitos(rndSci2, 6)}`
    sinSigno.push({
      entrada: `${cuerpo}E${10 + entero(rndSci2, 5)}`,
      descriptivo: 'cientifica-sin-signo',
    })
  }
  cats.push(
    correr(
      copia,
      categoria('cientifica-sin-signo', 'Notación científica sin signo (E10)', 'descriptivo'),
      sinSigno,
    ),
  )

  const rndOcho = mulberry32(semillaDe(SEMILLA_BANCO, 'local8'))
  const ochos: Caso[] = []
  for (let i = 0; i < CASOS; i++) {
    ochos.push({
      entrada: String(2 + entero(rndOcho, 8)) + digitos(rndOcho, 7),
      descriptivo: 'local8',
    })
  }
  cats.push(
    correr(
      copia,
      categoria('local-8', 'Local de 8 dígitos, sin característica', 'descriptivo'),
      ochos,
    ),
  )

  const truncados: Caso[] = pool(copia, 'truncado').map((n) => {
    const local = n.local.slice(0, -1)
    return {
      entrada: `0${n.area} ${local}`,
      descriptivo: 'truncado' as const,
      zonaConCuatro: AREAS_CON_CUATRO.has(n.area) && local.length === 6,
    }
  })
  cats.push(
    correr(
      copia,
      categoria('truncado', 'Número real con el último dígito de menos', 'descriptivo'),
      truncados,
    ),
  )

  const rndInv = mulberry32(semillaDe(SEMILLA_BANCO, 'inventado'))
  const inventados: Caso[] = []
  const largos = [9, 10, 11, 13, 14, 16]
  for (let i = 0; i < CASOS; i++) {
    const largo = largos[i % largos.length]
    inventados.push({
      entrada: String(1 + entero(rndInv, 9)) + digitos(rndInv, largo - 1),
      descriptivo: 'inventado',
    })
  }
  cats.push(
    correr(
      copia,
      categoria('inventado', 'Cadena de dígitos inventada, de largo variable', 'descriptivo'),
      inventados,
    ),
  )

  return cats
}

/** Las áreas viejas que usa el banco existen en esta copia. */
export function areasViejasEnCopia(copia: CopiaEnacom): string[] {
  return [...new Set(Object.values(VIEJAS).map((v) => v.nueva))].filter((area) => !copia.ind[area])
}
