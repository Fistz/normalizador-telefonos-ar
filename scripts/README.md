# Programas de mantenimiento

No hacen falta para usar el normalizador. Se corren desde la carpeta principal del repo.

| Archivo                 | Qué hace                                                                                                        | Cómo se corre                                                                                            |
| ----------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `actualizar-enacom.py`  | Busca si ENACOM publicó datos nuevos y actualiza la copia. Usa los dos programas que siguen.                    | GitHub lo corre una vez por mes. [Cómo correrlo a mano](../docs/origen-de-los-datos.md#cómo-actualizar). |
| `generar-numeracion.py` | Convierte la planilla de ENACOM en `datos/enacom_lookup.json`.                                                  | Lo llama `actualizar-enacom.py`.                                                                         |
| `uniformar-lugares.mjs` | Corrige los nombres de las localidades, que ENACOM publica sin tildes.                                          | Lo llama `actualizar-enacom.py`.                                                                         |
| `lugares-reglas.mjs`    | Las reglas de texto que usa `uniformar-lugares.mjs`.                                                            | No se corre solo.                                                                                        |
| `requirements.txt`      | Lo que hay que instalar en Python para `actualizar-enacom.py`.                                                  | `pip install -r scripts/requirements.txt`                                                                |
| `comparar-con-main.ts`  | Muestra qué números cambian de resultado entre tu versión y la de `main`.                                       | `npm run comparar`                                                                                       |
| `evaluacion.ts`         | Corre la [prueba de calidad](../docs/prueba-de-calidad.md).                                                     | `npm run eval`                                                                                           |
| `revisar-paquete.mjs`   | Controla que quien instala el normalizador reciba solo lo necesario, sin pruebas ni programas de mantenimiento. | `node scripts/revisar-paquete.mjs`                                                                       |
