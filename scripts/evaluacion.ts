/**
 * Informe de la evaluación. Se corre desde la raíz del repo:
 *
 *   npm run eval                  muestra el informe
 *   npm run eval -- --escribir    además actualiza los resultados en docs/prueba-de-calidad.md
 *
 * No modifica datos ni el normalizador. La tarea mensual de ENACOM usa --escribir, porque con una
 * copia nueva los resultados cambian. Sale con código 1 solo si se rompe una
 * invariante del conjunto cerrado o si se exporta un argentino fuera de bloque.
 */

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { bloqueResultados, correrEvaluacion, textoInforme } from '../src/evaluacion/informe'

function commitDelNormalizador(): string {
  try {
    return execFileSync('git', ['merge-base', 'HEAD', 'main'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    return 'desconocido'
  }
}

const informe = correrEvaluacion()
process.stdout.write(
  [
    `Normalizador evaluado (merge-base con main): ${commitDelNormalizador()}`,
    'Esta corrida no cambia src/normalizer.',
    '',
    textoInforme(informe),
  ].join('\n'),
)

if (process.argv.includes('--escribir')) {
  const DOCUMENTO = 'docs/prueba-de-calidad.md'
  const texto = readFileSync(DOCUMENTO, 'utf8')
  // El bloque de código que empieza con la fecha de la copia es el único que se reemplaza.
  const bloque = /```\nCopia de ENACOM: [\s\S]*?\n```/
  if (!bloque.test(texto)) throw new Error(`No encontré los resultados en ${DOCUMENTO}`)
  writeFileSync(
    DOCUMENTO,
    texto.replace(bloque, () => '```\n' + bloqueResultados(informe) + '\n```'),
  )
  console.log(`\nResultados actualizados en ${DOCUMENTO}`)
}
process.exit(informe.ok ? 0 : 1)
