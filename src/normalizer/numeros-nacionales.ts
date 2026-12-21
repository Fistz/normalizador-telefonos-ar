/** Numeración nacional no geográfica: 0800, 0810, 0600 y 0610. */

import { type Aviso, conAvisos } from './avisos.ts'
import { errorResult } from './helpers.ts'
import type { NormalizeResult } from './types.ts'

/** null si el número no empieza con ninguno de esos prefijos. */
export function leerNumeroNacional(
  rawStr: string,
  sinInterno: string,
  avisoInterno: Aviso[],
): NormalizeResult | null {
  // Numeración nacional no geográfica: 0800 (gratuito), 0810 (cargo compartido: paga una parte
  // quien llama y otra quien recibe), 0600 (servicios con tarifa adicional) y 0610 (acceso
  // a internet). Todos llevan 7 dígitos después del prefijo.
  // Si viene con código de país (+54 o 54), lo quitamos antes de chequear el prefijo.
  const digits0800raw = sinInterno.replace(/\D/g, '')
  let digits0800 =
    digits0800raw.startsWith('54') && digits0800raw.length >= 10
      ? digits0800raw.slice(2)
      : digits0800raw
  // Ya escrito en formato internacional (+54 800 ...): el 0 de adelante no se marca desde
  // afuera. Solo con el 54, porque ninguna característica geográfica empieza con 8.
  if (digits0800raw.startsWith('54') && /^[68][01]0\d{7}$/.test(digits0800)) {
    digits0800 = '0' + digits0800
  }
  if (/^0[68][01]0/.test(digits0800)) {
    const prefix = digits0800.slice(0, 4) // '0800', '0810', '0600' o '0610'
    const localPart = digits0800.slice(4)
    // Con menos de 7 dígitos falta alguno: no es un número que se pueda llamar.
    if (localPart.length >= 7) {
      const formatted =
        localPart.length === 7
          ? `${prefix}-${localPart.slice(0, 3)}-${localPart.slice(3)}`
          : `${prefix}-${localPart}`
      // ENACOM: el número nacional tiene 10 dígitos (800 + 7). Su E.164 es +54 y esos 10
      // dígitos, sin el 0 de discado nacional. Con dígitos de más no hay número que armar.
      const plan = localPart.length === 7
      const avisos: Aviso[] = plan
        ? [{ codigo: 'numero-nacional', prefijo: prefix }, ...avisoInterno]
        : [
            { codigo: 'numero-nacional', prefijo: prefix },
            { codigo: 'nacional-con-otro-largo', prefijo: prefix },
            ...avisoInterno,
          ]
      return conAvisos(
        {
          original: rawStr,
          normalizado: formatted,
          e164: plan ? `+54${digits0800.slice(1)}` : '',
          indicativo: prefix,
          localidad: 'Nacional',
          provincia: '-',
          tipo: prefix,
          // Con dígitos de más no es un número del plan: queda para revisar.
          certeza: plan ? ('Alta' as const) : ('Baja' as const),
          error: false,
        },
        avisos,
      )
    } else {
      return errorResult(rawStr, { codigo: 'nacional-incompleto', prefijo: prefix })
    }
  }

  return null
}
