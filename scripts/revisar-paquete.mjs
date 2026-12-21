/**
 * Revisa lo que se lleva quien instala el paquete: arma el paquete sin publicarlo
 * (`npm pack --dry-run`) y controla que traiga solo lo necesario para usarlo. Así no viajan por
 * error las pruebas, los scripts o los documentos internos. Correr después de `npm run build`:
 *
 *   node scripts/revisar-paquete.mjs
 */
import { execFileSync } from 'node:child_process'

const PERMITIDOS = [
  /^package\.json$/,
  /^README\.md$/,
  /^LICENSE$/,
  /^datos\/enacom_lookup\.json$/,
  /^dist\/[\w.-]+\.(js|d\.ts)$/,
]
const OBLIGATORIOS = ['dist/index.js', 'dist/index.d.ts', 'datos/enacom_lookup.json', 'LICENSE']
// Un poco más que hoy (230 kB): si crece mucho de golpe, algo se coló.
const MAXIMO_KB = 400

const [info] = JSON.parse(
  execFileSync('npm', ['pack', '--dry-run', '--json'], { encoding: 'utf8' }),
)
const archivos = info.files.map((f) => f.path)
const problemas = [
  ...archivos.filter((a) => !PERMITIDOS.some((p) => p.test(a))).map((a) => `sobra: ${a}`),
  ...archivos.filter((a) => /\.test\./.test(a)).map((a) => `es una prueba: ${a}`),
  ...OBLIGATORIOS.filter((a) => !archivos.includes(a)).map((a) => `falta: ${a}`),
]
const kb = Math.round(info.size / 1024)
if (kb > MAXIMO_KB) problemas.push(`pesa ${kb} kB comprimido (máximo ${MAXIMO_KB} kB)`)

if (problemas.length) {
  console.error('El paquete no está como debería:\n- ' + problemas.join('\n- '))
  process.exit(1)
}
console.log(`Paquete OK: ${archivos.length} archivos, ${kb} kB comprimido.`)
