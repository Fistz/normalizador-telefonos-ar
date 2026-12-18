# Normalizador de teléfonos argentinos

> Normalizes Argentine phone numbers to E.164 and tells landlines from mobiles, using ENACOM's public numbering plan. Docs are in Spanish.

Toma un teléfono argentino escrito como venga (`0351 15 644-3579`, `11 4606 8565`, `(0223) 405-1234`) y devuelve:

- el número en formato internacional **E.164** (`+5493516443579`), listo para importar en un CRM o en WhatsApp;
- la **localidad** y la **provincia** de la característica;
- el **tipo de línea**, como código: `fijo`, `celular`, `0800`, `0810`, `extranjero`…;
- una **certeza** (Alta, Media, Baja) y los **avisos**: una lista de códigos (`quince-en-fijo`, `doble-cero`, `falta-caracteristica`…) que dice qué hizo con el número o por qué no pudo leerlo. Son códigos y no frases, para que cada quien los muestre en su idioma.

Este repo trae el algoritmo, sus datos y sus pruebas, para quien quiera usarlo, mejorarlo, auditarlo o llevarlo a otro lenguaje.

## Qué problema resuelve

Las bases de contactos están escritas de mil formas: con 0 y sin 0, con 15, con la característica repetida, con un dígito de más, con dos números en la misma celda. Para saber si un número es celular o fijo no alcanza con mirar cuántos dígitos tiene: hay que buscar a qué **bloque de numeración** pertenece, y eso lo publica ENACOM.

Este normalizador hace las dos cosas:

1. **Consulta la numeración oficial.** Cada número se ubica en un bloque de la copia de ENACOM que viene en `datos/`. El tipo sale de ese bloque, no de una suposición. Si el bloque no existe, el número no se da por bueno.
2. **Conoce los errores de carga comunes** y los corrige solo cuando el resultado cae en un bloque real:
   - la característica repetida (`0351 351 644-3579`) o escrita después del número;
   - un dígito o un 0 de más;
   - un 15 escrito en un número que ENACOM registra como fijo (queda con certeza Media y el aviso `quince-en-fijo`);
   - características viejas que cambiaron con la Resolución 25/2011;
   - varios números en una misma celda, rellenos como `0` o `.` para "no tiene", números del exterior, notación científica de Excel.

Lo que no puede decidir con seguridad no lo inventa: lo marca para que una persona lo mire. Un caso que sí decide es el de 8 dígitos sin característica (`4606-5234`): se lee como del 11 (AMBA) solo si ese número cae en un bloque de ENACOM del 11, y sale con el aviso `caracteristica-11-inferida` para que quien lo use sepa que la característica no estaba escrita.

El normalizador es determinístico: la misma entrada da siempre la misma salida, cada regla está en el código y cada resultado se puede rastrear hasta un bloque de ENACOM. Corre entero en la máquina de quien lo usa: los teléfonos no salen a ningún servidor.

## Uso

Requiere Node 22 o más nuevo. No está publicado en el registro de npm: se instala desde GitHub, con la versión fija.

```bash
npm install github:Fistz/normalizador-telefonos-ar#v2.1.1
```

Al instalarlo, npm lo compila a JavaScript (`dist/`), así que se puede importar desde Node o desde un proyecto con bundler (Vite, webpack), en JavaScript o TypeScript.

```js
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { enacomDesdeJson, normalizePhone } from 'normalizador-telefonos-ar'

// La copia de ENACOM viene dentro del paquete.
const ruta = createRequire(import.meta.url).resolve(
  'normalizador-telefonos-ar/datos/enacom_lookup.json',
)
const { indLookup, indbloqData } = enacomDesdeJson(JSON.parse(readFileSync(ruta, 'utf8')))

// telefono: el texto tal como está en la base, por ejemplo '0351 15 612-xxxx' (un celular de
// Córdoba, con las x cambiadas por dígitos).
const r = normalizePhone(telefono, indLookup, indbloqData)
// { e164: '+549351612xxxx', tipo: 'celular', localidad: 'Córdoba', certeza: 'Alta', ... }
```

En el navegador, `loadEnacom(url)` baja el mismo JSON (unos 2,4 MB) desde donde lo sirvas y lo prepara.

Qué funciones hay, qué trae cada campo del resultado y qué quiere decir cada aviso: [docs/api.md](docs/api.md).

Para probarlo desde una copia del repo: `npm install` y después `node ejemplos/uso-basico.mjs "0351 15 612-xxxx"`, con las x cambiadas por dígitos.

Los teléfonos de este README y del repo no son de nadie: los que están completos caen en bloques que ENACOM no asignó (por eso, con la copia real, salen como "no figura"), y los de bloques reales llevan `xxxx` al final.

## Cómo está organizado

| Carpeta           | Qué hay                                                                                                                                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/normalizer/` | El algoritmo. `normalize.ts` es la entrada; `formatos.ts`, `corrections.ts`, `caracteristica-vieja.ts` y `sugerencias.ts` tienen las reglas de corrección. Las pruebas (`*.test.ts`) están en la misma carpeta. |
| `src/evaluacion/` | La suite de evaluación: arma números a partir de los bloques de ENACOM y mide si se leen bien.                                                                                                                  |
| `datos/`          | La copia de ENACOM (`enacom_lookup.json`) y la tabla oficial de características. De dónde sale cada dato: [docs/datos.md](docs/datos.md).                                                                       |
| `scripts/`        | Actualizar los datos de ENACOM, evaluar y comparar contra otra versión.                                                                                                                                         |
| `ejemplos/`       | Un ejemplo de uso.                                                                                                                                                                                              |

## Cómo se mide

No hay un porcentaje único de precisión, a propósito: una base etiquetada a mano mezcla sus propios errores con los de la herramienta. En cambio, la evaluación construye cada caso desde un bloque de ENACOM, lo escribe de varias formas conocidas y controla que vuelva al mismo número. Es reproducible con dos semillas fijas:

```bash
npm run eval
```

Qué promete, qué no y cómo está armada: [docs/evaluacion.md](docs/evaluacion.md).

## Cómo proponer un cambio

1. Hacé un fork y una rama.
2. Si encontraste un número que sale mal, agregá primero un test que lo muestre, con un número **inventado** de la misma forma (nunca el teléfono de una persona o de una empresa). Antes de subirlo, buscalo en la web.
3. Corré los mismos chequeos que el CI:
   ```bash
   npm run lint && npm run format:check && npm run typecheck && npm run test:run && npm run knip
   ```
4. Corré `npm run comparar`. Escribe un número por cada bloque de ENACOM de varias formas y lo pasa por tu versión y por la de `main`: lista lo que antes salía bien y ahora sale distinto, y lo que tu cambio rescata de más. Tarda menos de un minuto.
5. Abrí un Pull Request contando qué caso resuelve. Si cambia la salida a propósito, explicá por qué.

Ningún cambio entra a `main` sin la aprobación de quien mantiene el repo.

## Datos

La copia de ENACOM se actualiza sola una vez por mes con GitHub Actions ([docs/datos.md](docs/datos.md)). La fecha de la copia está en `meta.numeracion.copia` del JSON.

## Licencia y atribuciones

El código es [MIT](LICENSE): se puede usar, modificar y redistribuir, también con fines comerciales, manteniendo el aviso de autoría.

Los datos de `datos/` vienen de fuentes públicas:

- Numeración y asignaciones: [ENACOM](https://www.enacom.gob.ar). ENACOM publica esta información en su sitio, pero no le asigna una licencia ni términos de uso: ni la página [Asignaciones a la fecha](https://www.enacom.gob.ar/asignaciones-a-la-fecha_p445) ni sus fichas en datos.gob.ar indican una (revisado el 2026-12-16). Por eso este repo no la relicencia (la licencia MIT cubre solo el código) y cita a ENACOM como fuente. Quien redistribuya estos datos debe citarla también.
- Nombres de localidades: adaptados de [Georef](https://www.argentina.gob.ar/georef), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es).

Detalle en [docs/datos.md](docs/datos.md).
