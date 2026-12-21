/**
 * La numeración de ENACOM, del JSON publicado a los datos que usa el normalizador.
 *
 * El JSON usa claves cortas (ind/ib, loc/prov/tipo, l/t/i/p) para pesar menos. Acá se pasan a
 * nombres explícitos, en un solo lugar: los scripts y las pruebas usan esta función.
 */

import type { EnacomData, IndEntry, IndbloqEntry } from './types.ts'

type Fila = Record<string, string | undefined>

/** El contenido de `enacom_lookup.json`, ya leído, como lo usa el normalizador. */
export function enacomDesdeJson(json: unknown): EnacomData {
  const { ind, ib } = json as { ind: Record<string, Fila>; ib: Record<string, Fila> }

  const indLookup: Record<string, IndEntry> = {}
  for (const [k, v] of Object.entries(ind)) {
    indLookup[k] = {
      localidad: v.loc ?? v.localidad ?? '',
      provincia: v.prov ?? v.provincia ?? '',
      tipo: v.tipo ?? '',
    }
  }

  const indbloqData: Record<string, IndbloqEntry> = {}
  for (const [k, v] of Object.entries(ib)) {
    const provincia = v.p ?? v.provincia
    indbloqData[k] = {
      localidad: v.l ?? v.localidad ?? '',
      tipo: v.t ?? v.tipo ?? '',
      indicativo: v.i ?? v.indicativo ?? '',
      ...(provincia ? { provincia } : {}),
    }
  }

  return { indLookup, indbloqData }
}

/** Baja el JSON de ENACOM desde una URL pública. */
export async function loadEnacom(jsonUrl: string): Promise<EnacomData> {
  const res = await fetch(jsonUrl)
  if (!res.ok) throw new Error(`No se pudo cargar ENACOM: ${res.status}`)
  return enacomDesdeJson(await res.json())
}
