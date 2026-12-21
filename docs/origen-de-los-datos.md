# Origen de los datos

Todo lo que el normalizador sabe de la numeración vive en `datos/enacom_lookup.json`. Este documento dice de dónde sale y cómo se actualiza. El mismo JSON guarda estas fuentes en su clave `meta`.

## De dónde sale cada dato

| Dato                                      | Fuente                                                                                                                                                        | De cuándo es la copia            |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Bloques: operador, tipo y localidad       | [Asignaciones a la fecha](https://www.enacom.gob.ar/asignaciones-a-la-fecha_p445), de ENACOM                                                                  | `meta.numeracion.copia` del JSON |
| Nombre y provincia de cada característica | [Indicativos interurbanos](https://www.enacom.gob.ar/indicativos-interurbanos_p143), de ENACOM. Copia literal en `datos/indicativos-enacom.json`              | Consultada el 2026-11-02         |
| Nombres con tilde                         | [Localidades de Georef](https://apis.datos.gob.ar/georef/api/v2.0/localidades.csv), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es) | Se descarga sola al actualizar   |

**Fecha de la copia:** es la fecha de guardado del archivo de ENACOM "Asignaciones a la fecha", no la de publicación.

Los nombres de lugares de Georef están adaptados (se les corrigen mayúsculas, tildes y abreviaturas). Quien reutilice `datos/enacom_lookup.json` debe mantener esta atribución.

## Límites

- **Una característica puede atender pueblos de la provincia vecina.** Bernasconi está en La Pampa, pero usa la 2925, que ENACOM registra en Buenos Aires. Si Georef ubica al pueblo en una sola provincia, ese bloque guarda la del pueblo en la clave `p`. Si hay dudas, se usa la provincia de la característica.
- **La copia de la tabla oficial lleva una huella.** `datos/indicativos-enacom.json` guarda la huella SHA-256 que se calculó al descargarla, y un test falla si alguien edita la copia a mano por accidente. La huella vive en el mismo repo: protege contra ediciones sueltas, no prueba que la copia coincida con la página de ENACOM. Los "?" son eñes y diéresis que la página publica mal codificadas: el script recupera la letra con Georef.
- **Bloques nuevos.** Los que trae cada copia toman el nombre de ENACOM y `uniformar-lugares.mjs` los corrige con Georef. Si un nombre no coincide con Georef, queda en formato título y sin tildes.
- **ENACOM registra para qué se asignó un bloque.** No dice qué es hoy cada línea, y por eso un número escrito como celular en un bloque fijo queda marcado para verificar.

## Cómo actualizar

Desde la carpeta del repo (el script usa rutas relativas al repo):

```bash
pip install -r scripts/requirements.txt
python scripts/actualizar-enacom.py --solo-mirar   # dice si hay copia nueva y qué cambiaría
python scripts/actualizar-enacom.py                # la aplica
```

El script busca el archivo más nuevo en la página de ENACOM, lo baja a una carpeta temporal y compara su fecha con la copia actual. Si es nueva, genera los bloques (`generar-numeracion.py`) y corrige los nombres con Georef (`uniformar-lugares.mjs`). Al final muestra cuántos bloques se dieron de alta, de baja y cuántos cambiaron de tipo.

Después:

1. `npm run eval -- --escribir`, que actualiza los resultados de la prueba de calidad.
2. `npm run test:run`. Los tests de `enacom-data.test.ts` revisan el JSON.
3. `npm run comparar`, para ver qué números cambian de resultado.
4. Un PR con la salida del script en la descripción.

**Si ENACOM agrega o cambia una característica**, el script se frena con "Características que no están en la tabla oficial". Ese paso sigue siendo a mano: copiá de nuevo la tabla "Indicativos interurbanos" en `datos/indicativos-enacom.json`, cambiá `consultado` y guardá la huella SHA-256 de `JSON.stringify` de `indicativos`, calculada sobre los datos leídos de la página.

## Cada cuánto

Una vez por mes: `.github/workflows/enacom-mensual.yml` corre el día 1 a las 9:00 (hora de Argentina).

- **Si hay copia nueva**, actualiza los resultados de la [prueba de calidad](prueba-de-calidad.md), corre lint, tipos y tests, sube la versión (por ejemplo de 2.0.0 a 2.0.1), agrega la línea en el CHANGELOG y abre un PR con la salida del script. Conviene mirar las bajas y los cambios de tipo si los hay.
- **Al mergear ese PR**, `.github/workflows/publicar-version.yml` crea el tag (`v2.0.1`) y la release. Quien instaló una versión fija la cambia por la nueva para recibir los datos. Lo mismo pasa con cualquier PR que cambie la versión de `package.json`.
- **Si no hay**, no hace nada.
- **Si falla** (ENACOM cambió la página, no respondió, o un test falló), GitHub manda el mail de "workflow failed". La salida queda en la pestaña Actions.
- **Para correrla en el momento:** pestaña Actions → "ENACOM mensual" → "Run workflow".

Para que pueda abrir PRs, el repo necesita en Settings → Actions → General: "Allow GitHub Actions to create and approve pull requests". Sin esa opción, la tarea falla al abrir el PR y GitHub manda el mail de "workflow failed".

Un PR abierto por GitHub Actions no dispara el CI por su cuenta, y `main` no acepta nada sin el chequeo `ci`. Por eso la tarea, después de abrir el PR, lanza `ci.yml` sobre la rama del PR.
