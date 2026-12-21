/** Reglas de texto para uniformar nombres de lugares. */

const PALABRAS_MENORES = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y'])

const PROVINCIAS = {
  CORDOBA: 'Córdoba',
  'ENTRE RIOS': 'Entre Ríos',
  NEUQUEN: 'Neuquén',
  'RIO NEGRO': 'Río Negro',
  TUCUMAN: 'Tucumán',
  'CIUDAD AUTONOMA DE BUENOS AIRES': 'Ciudad Autónoma de Buenos Aires',
  'TIERRA DEL FUEGO, ANTARTIDA E ISLAS DEL ATLANTICO SUR': 'Tierra del Fuego',
}

/** Para comparar: sin tildes, en mayúsculas y con los espacios y apóstrofes parejos. */
export function clave(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[´`’']/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
}

/** "SAN LUIS (PROV. SAN LUIS)" → "SAN LUIS". La provincia ya tiene su propia columna. */
export function sinAclaracion(nombre) {
  return String(nombre ?? '')
    .replace(/\s*\(.*$/, '')
    .trim()
}

/** Abreviaturas de ENACOM que Georef no usa. */
export function nombrePrevio(nombre) {
  return nombre.replace(/´/g, "'")
}

/** Mayúsculas parejas para los nombres que no están en Georef: quedan prolijos, sin tildes inventadas. */
export function tituloPrevio(nombre) {
  return nombre
    .toLowerCase()
    .split(' ')
    .map((palabra, i) => {
      if (i > 0 && PALABRAS_MENORES.has(palabra)) return palabra
      return palabra.replace(/^(o')?(\p{L})/u, (m) => m.toUpperCase())
    })
    .join(' ')
}

const NOMBRES_PROVINCIAS = [
  'Buenos Aires',
  'Catamarca',
  'Chaco',
  'Chubut',
  'Corrientes',
  'Formosa',
  'Jujuy',
  'La Pampa',
  'La Rioja',
  'Mendoza',
  'Misiones',
  'Salta',
  'San Juan',
  'San Luis',
  'Santa Cruz',
  'Santa Fe',
  'Santiago del Estero',
  ...Object.values(PROVINCIAS),
]

/** Provincias que comparten límite. Buenos Aires incluye el AMBA. */
const LIMITROFES = {
  'Buenos Aires': [
    'Córdoba',
    'Santa Fe',
    'Entre Ríos',
    'La Pampa',
    'Río Negro',
    'Ciudad Autónoma de Buenos Aires',
  ],
  'Ciudad Autónoma de Buenos Aires': ['Buenos Aires'],
  Catamarca: ['Salta', 'Tucumán', 'Santiago del Estero', 'Córdoba', 'La Rioja'],
  Chaco: ['Formosa', 'Salta', 'Santiago del Estero', 'Santa Fe', 'Corrientes'],
  Chubut: ['Río Negro', 'Santa Cruz'],
  Córdoba: [
    'Santiago del Estero',
    'Santa Fe',
    'Buenos Aires',
    'La Pampa',
    'San Luis',
    'La Rioja',
    'Catamarca',
  ],
  Corrientes: ['Chaco', 'Santa Fe', 'Entre Ríos', 'Misiones'],
  'Entre Ríos': ['Santa Fe', 'Buenos Aires', 'Corrientes'],
  Formosa: ['Chaco', 'Salta'],
  Jujuy: ['Salta'],
  'La Pampa': ['Mendoza', 'San Luis', 'Córdoba', 'Buenos Aires', 'Río Negro', 'Neuquén'],
  'La Rioja': ['Catamarca', 'Córdoba', 'San Luis', 'San Juan'],
  Mendoza: ['San Juan', 'San Luis', 'La Pampa', 'Neuquén'],
  Misiones: ['Corrientes'],
  Neuquén: ['Mendoza', 'La Pampa', 'Río Negro'],
  'Río Negro': ['Neuquén', 'La Pampa', 'Buenos Aires', 'Chubut'],
  Salta: ['Jujuy', 'Formosa', 'Chaco', 'Santiago del Estero', 'Tucumán', 'Catamarca'],
  'San Juan': ['La Rioja', 'San Luis', 'Mendoza'],
  'San Luis': ['San Juan', 'La Rioja', 'Córdoba', 'La Pampa', 'Mendoza'],
  'Santa Cruz': ['Chubut', 'Tierra del Fuego'],
  'Santa Fe': [
    'Chaco',
    'Corrientes',
    'Entre Ríos',
    'Buenos Aires',
    'Córdoba',
    'Santiago del Estero',
  ],
  'Santiago del Estero': ['Salta', 'Chaco', 'Santa Fe', 'Córdoba', 'Catamarca', 'Tucumán'],
  'Tierra del Fuego': ['Santa Cruz'],
  Tucumán: ['Salta', 'Santiago del Estero', 'Catamarca'],
}

/** El nombre corto, para comparar. El AMBA cuenta como Buenos Aires. */
export function provinciaBase(provincia) {
  if (!provincia) return ''
  if (provincia.startsWith('Buenos Aires')) return 'Buenos Aires'
  if (provincia.startsWith('Tierra del Fuego')) return 'Tierra del Fuego'
  if (provincia.startsWith('Ciudad Autónoma')) return 'Ciudad Autónoma de Buenos Aires'
  return provincia
}

/**
 * La provincia de un pueblo homónimo solo se acepta si es la de la característica o una
 * limítrofe. Si no, es un homónimo de otra provincia y manda la de la característica.
 */
export function provinciaDePuebloAceptable(provinciaPueblo, provinciaCaracteristica) {
  const pueblo = provinciaBase(provinciaPueblo)
  const area = provinciaBase(provinciaCaracteristica)
  if (!pueblo || !area) return false
  if (pueblo === area) return true
  return (LIMITROFES[area] ?? []).includes(pueblo)
}

/** El nombre de provincia que se guarda, venga de ENACOM ("ENTRE RIOS", "AMBA") o de Georef. */
export function provinciaCorta(provincia) {
  if (!provincia) return ''
  const k = clave(provincia)
  if (k === 'BUENOS AIRES (AMBA)' || k === 'AMBA') return 'Buenos Aires (AMBA)'
  return PROVINCIAS[k] ?? NOMBRES_PROVINCIAS.find((n) => clave(n) === k) ?? provincia
}

/**
 * Nombres que ENACOM escribe distinto de Georef, por provincia de la característica.
 * Clave: "NOMBRE ENACOM|Provincia". Valor: el nombre oficial de Georef en esa provincia.
 * Se revisó cada uno contra localidades.csv: el nombre oficial existe en esa provincia.
 */
export const ALIAS = {
  'CATAMARCA|Catamarca': 'San Fernando del Valle de Catamarca',
  'METAN|Salta': 'San José de Metán',
  'GENERAL MADARIAGA|Buenos Aires': 'General Juan Madariaga',
  'BOLIVAR|Buenos Aires': 'San Carlos de Bolívar',
  'CAA CATI|Corrientes': 'Nuestra Señora del Rosario de Caá Catí',
  'SAN JULIAN|Santa Cruz': 'Puerto San Julián',
  'JACHAL|San Juan': 'San José de Jáchal',
  'JUAN B. ALBERDI|Buenos Aires': 'Juan Bautista Alberdi',
  'TRANCAS|Tucumán': 'Villa de Trancas',
  'BURRUYACU|Tucumán': 'Villa Burruyacú',
  'LA DULCE|Buenos Aires': 'Arroyo Dulce',
  'BOUCHARD|Córdoba': 'Hipólito Bouchard',
  'MONTE CRISTO|Córdoba': 'Montecristo',
  'OJO DE AGUA|Santiago del Estero': 'Villa Ojo de Agua',
  // Inferidos por cercanía y similitud (Georef, 40 km, provincia de la característica), revisados a mano.
  'AGUA CALIENTE|Jujuy': 'Aguas Calientes',
  'PLOMMER|Buenos Aires': 'Plomer',
  'EL HACHERAL|Jujuy': 'El Acheral',
  'CONHELLO|La Pampa': 'Conhelo',
  'CARABELAS|Buenos Aires': 'Las Carabelas',
  'CAMPAMENTOS|Mendoza': 'Los Campamentos',
  'TAMBERIA|San Juan': 'Tamberías',
  'TOMAS M. DE ANCHORENA|La Pampa': 'Tomás M. Anchorena',
  'IRENEO PORTELA|Buenos Aires': 'Irineo Portela',
  'RIOBAMBA|Córdoba': 'Río Bamba',
  'SAN JERONIMO SUR|Santa Fe': 'San Jerónimo Sud',
  '1 DE MAYO|Entre Ríos': '1º de Mayo',
  'CALABACILLAS|Entre Ríos': 'Calabacilla',
  'SAN FRANCISCO DE SANTE FE|Santa Fe': 'San Francisco de Santa Fe',
  'SAN MARCOS SUD|Córdoba': 'San Marcos',
  'VILLA LAS ROSAS|Córdoba': 'Villa de las Rosas',
  'EL DURAZNO SUR|Córdoba': 'El Durazno',
  'COSTA SACATE|Córdoba': 'Costasacate',
  'TOSQUITA|Córdoba': 'Tosquitas',
  'BARRIO LOS PESCADORES|Chaco': 'Barrio de los Pescadores',
  'DESIDERIO TELO|La Rioja': 'Desiderio Tello',
  'SAN ANTONIO SUR|Catamarca': 'San Antonio',
  'VILLA RESCATE|Tucumán': 'Villa Recaste',
  'SAN JUANCITO SUR|Jujuy': 'San Juancito',
  'INGENIERO THOMSON|Buenos Aires': 'Ingeniero Thompson',
  'BARRIO CHACRAMONTE|Río Negro': 'Barrio Chacra Monte',
  'ESTANCIA GUADALUPE|Córdoba': 'Estancia de Guadalupe',
  'BOCA DEL RIO|Córdoba': 'La Boca del Río',
  'CANADA DEL MACHADO SUR|Córdoba': 'Cañada de Machado',
  'CANADA DEL MACHADO NORTE|Córdoba': 'Cañada de Machado',
  'COLONIA CUATRO ESQUINAS|Córdoba': 'Colonia Las Cuatro Esquinas',
  'SCHAQUI|La Rioja': 'Shaqui',
  'VILLISMAN|Catamarca': 'Vilismán',
  'ASCENCION|Buenos Aires': 'Ascensión',
  'VAZQUEZ|Buenos Aires': 'Vázquez',
  'PHILIPPS|Mendoza': 'Phillips',
  'EMILIO BUNGE|Buenos Aires': 'Emilio V. Bunge',
  'COMANDANTE N. OTAMENDI|Buenos Aires': 'Comandante Nicanor Otamendi',
  'VILLA LIBERTADOR GENERAL SAN MARTIN|Entre Ríos': 'Villa Libertador San Martín',
  'SATURNINO M. LASPIUR|Córdoba': 'Saturnino María Laspiur',
  'ANIZACATE|Córdoba': 'Anisacate',
  'COLONIA DIEZ DE JULIO|Córdoba': 'Colonia 10 de Julio',
  'INGENIERO HUERGO|Río Negro': 'Ingeniero Luis A. Huergo',
  'LA CALDERILLA|Salta': 'La Caldera',
  'LAS PIRQUITAS|Catamarca': 'Villa Las Pirquitas',
  'ANIMAMA|Salta': 'Animaná',
  'LAGO MELIQUINA|Neuquén': 'Villa Lago Meliquina',
  '20 DE SETIEMBRE|Entre Ríos': 'XX de Setiembre',
  'SAN MIGUEL ARCANGEL|Buenos Aires': 'Colonia San Miguel Arcángel',
  'SALADERO M CABAL|Santa Fe': 'Saladero Mariano Cabal',
  'VILLA PARQUE LOS REARTES|Córdoba': 'Villa Ciudad Parque Los Reartes',
  'BARRIO QUINTO CUARTEL|San Juan': 'Quinto Cuartel',
  'ALTO DEL OLVIDO|Mendoza': 'Barrio Alto del Olvido',
  'JUAN DE LA PENA|Buenos Aires': 'Juan A. de la Peña',
  'YATAITY CALLE|Corrientes': 'Yatayti Calle',
  'LOTE PALOS BLANCOS|Jujuy': 'Palos Blancos',
}
