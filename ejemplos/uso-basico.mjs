/**
 * Ejemplo mínimo en Node, igual a como lo usa quien lo instala. Desde la raíz del repo, después
 * de `npm install` (que compila la librería en dist/), con uno o más teléfonos:
 *
 *   node ejemplos/uso-basico.mjs "0351 15 612-xxxx" "11 4788 xxxx"
 *
 * (cambiando las x por dígitos). El repo no trae teléfonos de ejemplo para no publicar números
 * que podrían ser de alguien.
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { enacomDesdeJson, normalizePhone } from 'normalizador-telefonos-ar'

const telefonos = process.argv.slice(2)
if (telefonos.length === 0) {
  console.error('Uso: node ejemplos/uso-basico.mjs "<teléfono>" ["<teléfono>" ...]')
  process.exit(1)
}

// La copia de ENACOM viene dentro del paquete.
const require = createRequire(import.meta.url)
const ruta = require.resolve('normalizador-telefonos-ar/datos/enacom_lookup.json')
const { indLookup, indbloqData } = enacomDesdeJson(JSON.parse(readFileSync(ruta, 'utf8')))

for (const crudo of telefonos) {
  const r = normalizePhone(crudo, indLookup, indbloqData)
  console.log(crudo, '→', {
    e164: r.e164,
    tipo: r.tipo,
    localidad: r.localidad,
    certeza: r.certeza,
    avisos: r.avisos.map((a) => a.codigo),
  })
}
