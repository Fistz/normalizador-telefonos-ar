/**
 * Reglas de corrección pre-procesamiento para números con errores de formato conocidos.
 *
 * Se aplican a la cadena de dígitos crudos (sin caracteres no numéricos) ANTES de
 * cualquier transformación en normalize.ts. Si una regla matchea, se retorna el número
 * corregido y se registra cuál regla se aplicó (en los avisos, con el código `regla`).
 *
 * Orden de aplicación: R1 → R2 → R3 → R4 (solo la primera que matchea).
 */

export type CorrectionResult = {
  /** Dígitos corregidos, listos para continuar el pipeline de normalización. */
  corrected: string
  /** Qué regla se aplicó; va en los avisos del resultado. */
  regla: 'R1' | 'R2' | 'R3' | 'R4'
}

/**
 * Intenta corregir errores de formato conocidos en una cadena de dígitos puros.
 *
 * @param digits - Cadena de solo dígitos (sin espacios, guiones ni paréntesis).
 * @returns La corrección aplicada, o null si el número no necesita corrección.
 */
export function applyCorrections(digits: string): CorrectionResult | null {
  // R1: Doble código de país
  // El prefijo de Argentina (54) aparece duplicado al inicio.
  // Ejemplo: 545493888498070 → 5493888498070
  if (digits.startsWith('5454')) {
    return {
      corrected: digits.slice(2),
      regla: 'R1',
    }
  }

  // R2: Nueve duplicado
  // El prefijo de celular (9) aparece dos veces después del código de país.
  // Ejemplo: 54992645360202 → 5492645360202
  if (digits.startsWith('5499')) {
    return {
      corrected: '549' + digits.slice(4),
      regla: 'R2',
    }
  }

  // R3: Cero sobrante en fijo
  // Hay un 0 entre el código de país (54) y el indicativo en un número fijo.
  // Se excluye BA (área 11) por ambigüedad histórica de longitud de número local.
  // Ejemplo: 540261234567 → 54261234567
  if (/^540[1-9]/.test(digits)) {
    const corrected = '54' + digits.slice(3)
    if (!corrected.startsWith('5411')) {
      return {
        corrected,
        regla: 'R3',
      }
    }
  }

  // R4: Cero sobrante en celular
  // Hay un 0 entre el prefijo de celular (549) y el indicativo.
  // Ejemplo: 5490387123456 → 549387123456
  if (/^5490[1-9]/.test(digits)) {
    return {
      corrected: '549' + digits.slice(4),
      regla: 'R4',
    }
  }

  return null
}
