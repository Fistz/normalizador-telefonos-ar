/**
 * Los pasos de un número argentino, sobre sus dígitos: código de país, 9, 0, 15, bloque de
 * ENACOM y certeza.
 */

import { type Aviso, conAvisos } from './avisos.ts'
import { COUNTRY_CODES } from './constants.ts'
import { applyCorrections } from './corrections.ts'
import { clasificarExtranjero, pareceDeMexico } from './extranjeros.ts'
import { errorResult } from './helpers.ts'
import type { Certeza, IndEntry, IndbloqEntry, NormalizeResult } from './types.ts'

/** Las características que tienen al menos un bloque en la copia de ENACOM. */
const caracteristicasConBloques = new WeakMap<object, Set<string>>()
function conBloques(indbloqData: Record<string, IndbloqEntry>): Set<string> {
  let set = caracteristicasConBloques.get(indbloqData)
  if (!set) {
    set = new Set(Object.values(indbloqData).map((b) => b.indicativo))
    caracteristicasConBloques.set(indbloqData, set)
  }
  return set
}

/** El bloque de ENACOM más largo (8, 7 o 6 dígitos) con el que empiezan los dígitos. */
function buscarBloque(
  digits: string,
  indbloqData: Record<string, IndbloqEntry>,
  sirve: (bloque: IndbloqEntry) => boolean = () => true,
): IndbloqEntry | undefined {
  for (const largo of [8, 7, 6]) {
    if (digits.length < largo) continue
    const bloque = indbloqData[digits.slice(0, largo)]
    if (bloque && sirve(bloque)) return bloque
  }
  return undefined
}

/** La característica más larga (4, 3 o 2 dígitos) con la que empiezan los dígitos. */
function buscarCaracteristica(
  digits: string,
  indLookup: Record<string, IndEntry>,
  sirve: (largo: number) => boolean = () => true,
): string | undefined {
  for (const largo of [4, 3, 2]) {
    const candidata = digits.slice(0, largo)
    if (indLookup[candidata] && sirve(largo)) return candidata
  }
  return undefined
}

/** EE.UU. y Canadá: 1, característica de 3 dígitos y número de 7; ni la característica ni la central empiezan con 0 o 1. */
const NANP = /^1[2-9]\d{2}[2-9]\d{6}$/

/**
 * Un código de país que no sea el 54, seguido de al menos 7 dígitos y no más de `maximo`: sirve
 * para sospechar que es un número del exterior escrito sin «+».
 *
 * Con el 1 adelante no alcanza: tiene que tener la forma del plan de EE.UU. y Canadá, 10 dígitos
 * después del 1 y el primero de 2 a 9. "1234567890" empieza con 1, pero +1 234567890 no es un
 * número de allá, y "11 5000 221" es un número argentino al que le falta un dígito.
 */
function buscarCodigoDePais(digits: string, maximo: number): string | undefined {
  for (const largo of [3, 2, 1]) {
    const codigo = digits.slice(0, largo)
    const resto = digits.slice(largo).length
    if (COUNTRY_CODES[codigo] && codigo !== '54' && resto >= 7 && resto <= maximo) {
      // El +1 es el código que más se confunde con un número argentino (11, 15): se pide la
      // forma del plan de EE.UU. y Canadá.
      return codigo === '1' && !NANP.test(digits) ? undefined : codigo
    }
  }
  return undefined
}

export function leerArgentino(
  rawStr: string,
  digitos: string,
  avisoInterno: Aviso[],
  indLookup: Record<string, IndEntry>,
  indbloqData: Record<string, IndbloqEntry>,
): NormalizeResult {
  let digits = digitos
  const digitsOriginal = digitos

  // Correcciones pre-procesamiento: errores de formato conocidos (R1–R4)
  const correction = applyCorrections(digits)
  if (correction) {
    digits = correction.corrected
  }

  const avisos: Aviso[] = []
  let isMobile = false
  let enacomTipo: string | null = null

  if (correction) avisos.push({ codigo: 'regla', regla: correction.regla })
  avisos.push(...avisoInterno)

  // Paso 1: Quitar código de país (54)
  if (digits.startsWith('0054')) {
    digits = digits.slice(4)
    avisos.push({ codigo: 'codigo-pais', prefijo: '0054' })
  } else if (digits.startsWith('054') && digits.length >= 12) {
    digits = digits.slice(3)
    avisos.push({ codigo: 'codigo-pais', prefijo: '054' })
  } else if (digits.startsWith('5490') && digits.length >= 13) {
    digits = digits.slice(2)
    avisos.push({ codigo: 'codigo-pais', prefijo: '54' })
  } else if (digits.startsWith('549') && digits.length >= 12) {
    digits = digits.slice(2) // Queda: 9XXXXXXXXXX
    avisos.push({ codigo: 'codigo-pais', prefijo: '54' })
  } else if (digits.startsWith('54') && digits.length >= 11) {
    digits = digits.slice(2)
    avisos.push({ codigo: 'codigo-pais', prefijo: '54' })
  }

  // Paso 2: Manejar 9 de celular (formato internacional)
  // Con 13 dígitos solo vale si es 9 + característica + 15 + número ("+54 9 341 15 607 0808").
  const nueveCon15 =
    digits.length === 13 &&
    !!buscarCaracteristica(digits.slice(1), indLookup, (n) => digits.startsWith('15', 1 + n))
  if (digits.startsWith('9') && digits.length >= 10 && (digits.length <= 12 || nueveCon15)) {
    isMobile = true
    digits = digits.slice(1)
    avisos.push({ codigo: 'celular-9' })
  }

  // Paso 2b: Doble prefijo celular (9 + 15 sin indicativo)
  if (isMobile && digits.startsWith('15') && digits.length === 10) {
    digits = '11' + digits.slice(2)
    avisos.push({ codigo: 'doble-9-y-15' })
  }

  // Paso 3: Quitar 0 inicial (marcación local argentina)
  if (digits.startsWith('0') && digits.length >= 11 && digits.length <= 13) {
    digits = digits.slice(1)
    avisos.push({ codigo: 'cero-inicial' })
  }

  // Paso 3b: 15XXXXXXXX sin indicativo → celular AMBA
  if (digits.length === 10 && digits.startsWith('15') && !isMobile) {
    digits = '11' + digits.slice(2)
    isMobile = true
    avisos.push({ codigo: 'quince-sin-caracteristica' })
  }

  // Paso 3c: 15 después de la característica. Se saca antes de buscar el bloque: con el 15
  // puesto ningún bloque coincide, o coincide uno de otra característica (343 515 por 3435 15).
  if (digits.length === 12) {
    const area = buscarCaracteristica(digits, indLookup, (n) => digits.startsWith('15', n))
    if (area) {
      digits = area + digits.slice(area.length + 2)
      isMobile = true
      avisos.push({ codigo: 'celular-15' })
    }
  }

  // Paso 3d: sin característica. El número nacional tiene 10 dígitos (PFNN): con 8, la
  // característica tiene 2 y la única de 2 es el 11. Se decide por el largo ANTES de buscar el
  // bloque, porque "3516-xxxx" empieza como un bloque de Córdoba (351 6…) y "2214-xxxx" como
  // uno de La Plata (221 4…).
  if (digits.length === 8) {
    // Ninguna característica empieza con 0 ni con 1: "15 42-3456" es 15 + 6 dígitos, de
    // cualquier zona con característica de 4.
    if (/^[01]/.test(digits)) {
      return errorResult(rawStr, { codigo: 'falta-caracteristica' })
    }
    digits = '11' + digits
    avisos.push({ codigo: 'caracteristica-11-inferida' })
  } else if (digits.length === 7 || digits.length === 6) {
    return errorResult(rawStr, { codigo: 'falta-caracteristica' })
  } else if (digits.length === 9 && digits.startsWith('15')) {
    // "15 612-3579": 15 + 7 dígitos, de cualquier zona con característica de 3.
    return errorResult(rawStr, { codigo: 'falta-caracteristica' })
  }

  // Paso 4: Matching con ind+bloq (más preciso)
  let matchedInd: string | null = null
  let matchedInfo: IndEntry | null = null
  let bloqProvincia: string | null = null // solo si el pueblo del bloque está en otra provincia
  let bloqLocalidad: string | null = null // localidad específica del bloque, más precisa que la del indicativo

  const bloque = buscarBloque(digits, indbloqData)
  if (bloque) {
    matchedInd = bloque.indicativo
    enacomTipo = bloque.tipo
    matchedInfo = indLookup[matchedInd] ?? null
    bloqLocalidad = bloque.localidad ?? null
    bloqProvincia = bloque.provincia ?? null
  }

  // Paso 5: Si no matcheó ind+bloq, buscar solo por indicativo
  if (!matchedInd) {
    /** El abonado tiene el largo que pide la característica, con un dígito de margen. */
    const largoPosible = (abonado: string, n: number) => Math.abs(abonado.length - (10 - n)) <= 1
    // Prefijo 15 (celular antiguo): lo que queda detrás de la característica y el 15.
    const con15 = (n: number) => digits.startsWith('15', n) && largoPosible(digits.slice(n + 2), n)
    const area = buscarCaracteristica(
      digits,
      indLookup,
      (n) => digits.length > n && (con15(n) || largoPosible(digits.slice(n), n)),
    )
    if (area) {
      if (con15(area.length)) {
        isMobile = true
        digits = area + digits.slice(area.length + 2)
        avisos.push({ codigo: 'celular-15' })
      }
      matchedInd = area
      matchedInfo = indLookup[area]
    }
  }

  // Paso 6: Manejar prefijo 15 (celular formato antiguo) después de match
  if (matchedInd) {
    let localDigits = digits.slice(matchedInd.length)
    if (localDigits.startsWith('15')) {
      isMobile = true
      localDigits = localDigits.slice(2)
      digits = matchedInd + localDigits
      avisos.push({ codigo: 'celular-15' })
    }
  }

  // Si no hay match, último intento
  if (!matchedInd || !matchedInfo) {
    if (digits.length === 10) {
      const area = buscarCaracteristica(digits, indLookup)
      if (area) {
        matchedInd = area
        matchedInfo = indLookup[area]
      }
    }

    if (!matchedInd) {
      // Heurística: ¿posible número extranjero sin '+'?
      // Si tiene 11 o 12 dígitos, empieza con un prefijo de país conocido (distinto de 54) y
      // libphonenumber lo da por válido, mejor clasificarlo como probable extranjero que tirarlo
      // como error genérico. Con 10 no se arma: es el largo de un número completo sin código de
      // país en varios lugares, y tomar los primeros dígitos como código inventaría otro.
      // Un número argentino sin característica arranca muchas veces con 4 ("4412345 0320"):
      // sin + ni 00 no se lo sugiere como de Reino Unido, Noruega o Suiza.
      if (
        digitsOriginal.length >= 11 &&
        digitsOriginal.length <= 12 &&
        !digitsOriginal.startsWith('4')
      ) {
        const cc = buscarCodigoDePais(digitsOriginal, 11)
        // El +1 ya pasó por la forma de su plan (NANP).
        if (cc && (cc === '1' || clasificarExtranjero(digitsOriginal)?.valido)) {
          return conAvisos(
            {
              original: rawStr,
              normalizado: '+' + digitsOriginal,
              e164: '+' + digitsOriginal,
              indicativo: '',
              localidad: '',
              provincia: '',
              tipo: 'probable-extranjero',
              certeza: '-',
              error: false,
            },
            [
              { codigo: 'probable-extranjero', prefijo: cc, pais: COUNTRY_CODES[cc] },
              { codigo: 'verificar-a-mano' },
              ...avisoInterno,
            ],
          )
        }
      }
      const motivos: Aviso[] = [{ codigo: 'indicativo-no-reconocido', digitos: digits }]
      if (pareceDeMexico(rawStr)) {
        motivos.push({ codigo: 'falta-codigo-de-pais', prefijo: '52', pais: COUNTRY_CODES['52'] })
      }
      return errorResult(rawStr, ...motivos)
    }
  }

  // Paso 6b: Remover 0 sobrante en número local
  if (!enacomTipo && matchedInd) {
    const localCheck = digits.slice(matchedInd.length)
    const expectedLocal = 10 - matchedInd.length
    if (localCheck.length === expectedLocal + 1 && localCheck.startsWith('0')) {
      const correctedLocal = localCheck.slice(1)
      const correctedDigits = matchedInd + correctedLocal
      const propio = buscarBloque(correctedDigits, indbloqData, (b) => b.indicativo === matchedInd)
      if (propio) enacomTipo = propio.tipo
      digits = correctedDigits
      avisos.push({ codigo: 'cero-sobrante' })
    }
  }

  // Paso 7: Construir número normalizado
  const localDigits = digits.slice(matchedInd!.length)
  const expectedLocalLen = 10 - matchedInd!.length
  const localLenOk = localDigits.length === expectedLocalLen

  // Con un dígito de más o de menos no hay número que armar: se avisa qué pasa, pero no sale
  // nada para importar.
  if (!localLenOk) {
    const motivos: Aviso[] = [
      {
        codigo: 'longitud-inusual',
        tiene: localDigits.length,
        espera: expectedLocalLen,
        caracteristica: matchedInd!,
      },
    ]
    // Sugerir posible número extranjero sin '+'
    if (!avisos.some((a) => a.codigo === 'codigo-pais') && !digitsOriginal.startsWith('4')) {
      const cc = buscarCodigoDePais(digitsOriginal, 12)
      if (cc) motivos.push({ codigo: 'posible-extranjero', prefijo: cc, pais: COUNTRY_CODES[cc] })
    }
    return errorResult(rawStr, ...motivos)
  }

  // La característica de central no puede empezar con 0 ni con 1 (PFNN, punto III.2).
  if (/^[01]/.test(localDigits)) {
    return errorResult(rawStr, { codigo: 'empieza-con-0-o-1' })
  }

  // Determinar tipo final
  let tipoFinal: string
  // Si el número trae 15 (o 9) pero ENACOM marca el bloque como fijo, manda ENACOM: se exporta
  // como fijo y sin el 9, con certeza Media y el aviso quince-en-fijo, porque se escribió el 15
  // y la copia puede estar vieja.
  let contradiceBloque = false
  if (enacomTipo === 'FIJO' && isMobile) {
    tipoFinal = 'fijo'
    isMobile = false
    contradiceBloque = true
    avisos.push({ codigo: 'quince-en-fijo' })
  } else if (enacomTipo === 'FIJO') {
    tipoFinal = 'fijo'
  } else if (enacomTipo === 'CEL') {
    tipoFinal = 'celular'
    isMobile = true
  } else {
    tipoFinal = isMobile ? 'celular' : 'fijo'
  }

  // Formato E.164: el celular lleva un 9 después del código de país.
  const e164 = `+54${isMobile ? '9' : ''}${matchedInd}${localDigits}`

  // ENACOM nunca asigna el mismo número a dos áreas, así que un número asignado se lee de
  // una sola forma. Uno que no cae en ningún bloque está mal escrito, es inventado o es de un
  // bloque que la copia todavía no tiene: no se adivina el tipo ni se exporta. Queda armado como
  // sugerencia, para que quien revisa lo acepte si sabe que es real.
  // Solo se puede afirmar si la copia trae los bloques de esa característica (en la copia de ENACOM
  // los traen todas; en los datos de prueba chicos, no siempre).
  if (!enacomTipo && conBloques(indbloqData).has(matchedInd!)) {
    return {
      ...errorResult(rawStr, { codigo: 'no-figura', numero: e164 }),
      sugerencia: e164,
    }
  }

  // Usar la localidad del bloque si existe (más precisa), y la provincia del indicativo (la que registra ENACOM).
  // Ejemplo: bloque "LUJAN DE CUYO" + indicativo 261 "Mendoza ciudad" → localidad "Luján de Cuyo", provincia "Mendoza".
  const loc = bloqLocalidad ?? matchedInfo?.localidad ?? ''
  const prov = bloqProvincia ?? matchedInfo?.provincia ?? ''

  // Certeza
  // Sin bloque solo se llega acá si la copia no trae los bloques de la característica.
  let certeza: Certeza
  if (contradiceBloque) {
    certeza = 'Media'
  } else if (enacomTipo) {
    certeza = 'Alta'
  } else if (isMobile) {
    certeza = 'Media'
  } else {
    certeza = 'Baja'
  }

  // El 11 lo puso el normalizador: es lo más probable, pero nadie lo escribió.
  if (certeza === 'Alta' && avisos.some((a) => a.codigo === 'caracteristica-11-inferida')) {
    certeza = 'Media'
  }

  // Excel muestra un número largo como 5,49xxxE+12 y, si se copia o se guarda así, los dígitos
  // que no mostraba quedan en 0. Un número de 12 o 13 dígitos solos que termina
  // en cinco ceros o más es casi seguro uno de esos: se lee, pero no con certeza Alta.
  if (/^\d{12,13}$/.test(rawStr.trim()) && /0{5}$/.test(rawStr.trim())) {
    avisos.push({ codigo: 'posible-redondeo' })
    if (certeza === 'Alta') certeza = 'Media'
  }

  return conAvisos(
    {
      original: rawStr,
      normalizado: e164,
      e164,
      indicativo: matchedInd!,
      localidad: loc,
      provincia: prov,
      tipo: tipoFinal,
      certeza,
      error: false,
    },
    avisos,
  )
}
