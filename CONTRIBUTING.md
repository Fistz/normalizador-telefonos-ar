# Cómo aportar

Para reportar un número mal leído alcanza con la primera sección. Las otras son para quien quiera cambiar el código.

## Reportar un problema

Abrí un Issue (un reporte, en la pestaña _Issues_ de GitHub) que cuente qué entrada falla, qué salió y qué esperabas.

**Nunca pegues un teléfono real**, ni propio ni de otra persona o empresa. Conservá los primeros dígitos (la característica y el bloque) y cambiá los últimos 4 por `xxxx`: `0351 422-xxxx`, `011 4729-xxxx`. El problema casi siempre está en la forma de escribirlo, no en el número.

## Proponer un cambio

Hace falta Node 22 o más nuevo. Estos comandos instalan todo y corren los chequeos:

```bash
npm ci                 # instala las dependencias
npm run test:run       # corre las pruebas
npm run lint           # busca errores comunes
npm run format:check   # revisa el formato
npm run typecheck      # revisa los tipos de TypeScript
npm run knip           # busca código sin usar
npm run comparar       # muestra qué números cambian de resultado respecto de main
```

1. Hacé una copia del repo (_fork_) y una rama para tu cambio.
2. Agregá una prueba que falle sin tu cambio y pase con él.
3. Corré los chequeos de arriba. GitHub corre los mismos en cada pull request y además revisa el contenido del paquete y busca claves en la historia (gitleaks).
4. Abrí un _pull request_ (el pedido para que tu cambio entre) y explicá qué entrada cambia de resultado.

## Qué hay en este repo

### Carpetas

| Carpeta     | Qué tiene                                                                                                                                                                    |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`      | El código, con sus pruebas. [Qué hace cada archivo](src/README.md).                                                                                                          |
| `datos/`    | `enacom_lookup.json` es la copia de ENACOM que usa el normalizador. `indicativos-enacom.json` es la tabla oficial de características: sirve para armar y controlar la copia. |
| `docs/`     | Los documentos que enlaza el [README](README.md#documentos).                                                                                                                 |
| `ejemplos/` | Un programa corto que usa el normalizador, para copiar o probar.                                                                                                             |
| `scripts/`  | Programas para mantener el repo, como el que actualiza los datos. [Qué hace cada uno](scripts/README.md).                                                                    |
| `.github/`  | Tareas que GitHub corre solo (los chequeos de cada cambio, la actualización mensual de ENACOM, la publicación de versiones) y las plantillas para reportar un problema.      |

### Archivos de configuración

Están sueltos en la carpeta principal porque cada herramienta los busca ahí.

| Archivo               | Para qué sirve                                                                                  |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| `package.json`        | Nombre, versión, comandos y dependencias (el código de terceros que usa).                       |
| `package-lock.json`   | La versión exacta de cada dependencia, para que a todos se les instale lo mismo. Lo genera npm. |
| `tsconfig.json`       | Cómo se revisa el código, que está en TypeScript (JavaScript con tipos).                        |
| `tsconfig.build.json` | Cómo se convierte a JavaScript al instalarlo.                                                   |
| `vitest.config.ts`    | Vitest, que corre las pruebas.                                                                  |
| `eslint.config.js`    | ESLint, que busca errores comunes en el código.                                                 |
| `.prettierrc`         | Prettier, que mantiene parejo el formato del código.                                            |
| `knip.json`           | Knip, que busca código que nadie usa.                                                           |
| `.gitignore`          | Qué archivos no se suben nunca, como las planillas con teléfonos.                               |
| `.gitattributes`      | Que los archivos sean iguales en Windows, Mac y Linux.                                          |

## Reglas del código

- Un número completo de las pruebas, comentarios y documentos tiene que caer en un bloque que ENACOM no asignó: así no puede ser de nadie. Para que el normalizador lo lea, el bloque se agrega a `BLOQUES_DE_PRUEBA` (en `src/normalizer/enacom-para-pruebas.ts`) con la localidad y el tipo de un bloque real de la misma característica, y la prueba usa `tablaDePrueba()`. `numeros-de-prueba.test.ts` rechaza cualquier número completo en un bloque asignado, aunque termine en `0000` o `1234`.
- Para hablar de un bloque real, escribí el bloque y no un número: `0351 422-xxxx`, o la clave `351422`.
- Los 0800, 0810, 0600 y 0610 no están en la tabla de ENACOM, así que no hay forma de saber si están libres. Antes de agregar uno, buscalo en la web.
- Un archivo nuevo se agrega a la tabla que lo explica (en este archivo, en `src/README.md` o en `scripts/README.md`). Una prueba lo controla.
- Un comentario explica por qué el código hace algo que no es obvio.
- Una regla nueva corrige solo cuando el resultado cae en un bloque real. Si hay duda, no se exporta.
- Si `npm run comparar` muestra cambios y son a propósito, explicá por qué en el pull request.
- Los archivos de `datos/` no se editan a mano (ver [docs/origen-de-los-datos.md](docs/origen-de-los-datos.md)).

Al aportar aceptás que tu código se publique bajo la [licencia MIT](LICENSE) del repo.
