/**
 * Informe de la evaluación. Se corre desde la raíz del repo:
 *
 *   npm run eval
 *
 * No modifica datos ni el normalizador. Sale con código 1 solo si se rompe una
 * invariante del conjunto cerrado o si se exporta un argentino fuera de bloque.
 */

import { execFileSync } from 'node:child_process'
import { correrEvaluacion, textoInforme } from '../src/evaluacion/informe'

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
process.exit(informe.ok ? 0 : 1)
