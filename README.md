# Normalizador de teléfonos argentinos

> Normalizes Argentine phone numbers to E.164 and tells landlines from mobiles, using ENACOM's public numbering plan. Docs are in Spanish.

Este es el motor de **[Contactos Listos](https://contactoslistos.com.ar)**, la web para limpiar bases de teléfonos sin programar. La web instala este paquete para leer y clasificar cada número. La lógica está en un repo público y aparte para que sea:

- **Auditable:** podés ver cómo decide cada caso, con qué datos, qué pruebas pasa y en cuáles falla, antes de confiarle una base de contactos.
- **Reutilizable:** podés instalarla en tu propio proyecto, con licencia MIT.

Es una librería de JavaScript que recibe un teléfono argentino **escrito de cualquier forma** y lo devuelve **ordenado**: con el formato internacional (llamado E.164), y diciendo si es fijo o celular y de qué localidad es.

| Así está en la lista       | Número ordenado                    | Tipo           | Localidad     | Certeza |
| -------------------------- | ---------------------------------- | -------------- | ------------- | ------- |
| `0351 15 612-xxxx`         | `+549351612xxxx`                   | celular        | Córdoba       | Alta    |
| `(0223) 495-xxxx`          | `+54223495xxxx`                    | fijo           | Mar del Plata | Alta    |
| `612-xxxx 0351`            | `+549351612xxxx`                   | celular        | Córdoba       | Media   |
| `0351 15 422-xxxx`         | `+54351422xxxx`                    | fijo           | Córdoba       | Media   |
| `0351 422-xxxx / 612-xxxx` | `+54351422xxxx` y `+549351612xxxx` | fijo y celular | Córdoba       | Alta    |
| `s/n`                      | (nada)                             | sin teléfono   |               |         |

Las `x` ocupan el lugar de los últimos dígitos, para no publicar teléfonos de nadie. La certeza **Media** marca lo que conviene revisar: por ejemplo, en la cuarta fila alguien escribió un 15, pero ENACOM registra ese número como fijo.

Sirve para limpiar una lista de contactos antes de cargarla en un CRM o en WhatsApp. Corre en tu computadora: los teléfonos no se mandan a ningún servidor.

## Cómo decide

ENACOM, el organismo que regula las telecomunicaciones en Argentina, reparte los números en **bloques** y publica cuáles son de fijos y cuáles de celulares. Por ejemplo, todos los que empiezan con `351 612` son celulares de Córdoba. Este repo trae una copia de esa lista.

1. Busca a qué bloque pertenece el número. De ahí salen el tipo y la localidad.
2. Si no lo puede leer, prueba los errores de escritura comunes: la característica repetida o escrita al final, un 0 de más, un 15 donde no va, dos números en la misma celda. Lo corrige solo si el resultado cae en un bloque que existe.
3. Si sigue sin poder, no inventa: devuelve un error y un aviso que dice por qué. Si los dígitos admiten dos lecturas, elige una y avisa la otra, en los casos que [la prueba de calidad](docs/prueba-de-calidad.md#en-qué-casos-falla-o-duda) conoce.

No comprueba si la línea está activa ni si tiene WhatsApp. ENACOM informa para qué se asignó el número, no quién lo usa hoy.

## Cómo se usa

Hace falta Node 22 o más nuevo. Se instala desde GitHub:

```bash
npm install github:Fistz/normalizador-telefonos-ar#v2.1.2
```

```js
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { enacomDesdeJson, normalizePhone } from 'normalizador-telefonos-ar'

// La copia de ENACOM viene dentro del paquete.
const ruta = createRequire(import.meta.url).resolve(
  'normalizador-telefonos-ar/datos/enacom_lookup.json',
)
const { indLookup, indbloqData } = enacomDesdeJson(JSON.parse(readFileSync(ruta, 'utf8')))

// telefono es el texto tal como está en tu lista, por ejemplo '0351 15 612-xxxx'.
const r = normalizePhone(telefono, indLookup, indbloqData)
// { e164: '+549351612xxxx', tipo: 'celular', localidad: 'Córdoba', certeza: 'Alta', ... }
```

En el navegador, `loadEnacom(url)` baja la copia de ENACOM (unos 2,4 MB) desde donde la publiques.

Todas las funciones, los campos del resultado y los avisos están en el [manual de uso](docs/manual-de-uso.md).

Para probarlo sin escribir código, bajá el repo y corré esto, con las `x` cambiadas por dígitos:

```bash
npm install
node ejemplos/uso-basico.mjs "0351 15 612-xxxx"
```

## Qué hay en este repo

Para usar el normalizador alcanza con este README y el manual de uso. Lo demás es para quien quiera revisarlo o cambiarlo.

### Carpetas

| Carpeta     | Qué tiene                                                                                                                                                                    |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`      | El código, con sus pruebas. [Qué hace cada archivo](src/README.md).                                                                                                          |
| `datos/`    | `enacom_lookup.json` es la copia de ENACOM que usa el normalizador. `indicativos-enacom.json` es la tabla oficial de características: sirve para armar y controlar la copia. |
| `docs/`     | Los tres documentos de abajo.                                                                                                                                                |
| `ejemplos/` | Un programa corto que usa el normalizador, para copiar o probar.                                                                                                             |
| `scripts/`  | Programas para mantener el repo, como el que actualiza los datos. [Qué hace cada uno](scripts/README.md).                                                                    |
| `.github/`  | Tareas que GitHub corre solo (los chequeos de cada cambio, la actualización mensual de ENACOM, la publicación de versiones) y las plantillas para reportar un problema.      |

### Documentos

| Documento                                          | Qué responde                                                              |
| -------------------------------------------------- | ------------------------------------------------------------------------- |
| [Manual de uso](docs/manual-de-uso.md)             | Qué funciones hay, qué devuelven y qué significa cada aviso.              |
| [Origen de los datos](docs/origen-de-los-datos.md) | De dónde salen los datos, qué límites tienen y cómo se actualizan.        |
| [Prueba de calidad](docs/prueba-de-calidad.md)     | Cómo se comprueba que lee bien, con los resultados y los casos que falla. |
| [`CONTRIBUTING.md`](CONTRIBUTING.md)               | Cómo reportar un número mal leído o proponer un cambio.                   |
| [`LICENSE`](LICENSE)                               | El permiso legal para usar el código.                                     |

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

## Licencia y atribuciones

El código tiene licencia [MIT](LICENSE): se puede usar, modificar y redistribuir, también con fines comerciales, manteniendo el aviso de autoría.

Los datos de `datos/` vienen de fuentes públicas:

- Numeración y asignaciones: [ENACOM](https://www.enacom.gob.ar). ENACOM publica esta información en su sitio, pero no le asigna una licencia ni términos de uso: ni la página [Asignaciones a la fecha](https://www.enacom.gob.ar/asignaciones-a-la-fecha_p445) ni sus fichas en datos.gob.ar indican una (revisado el 2026-12-16). Por eso este repo no la relicencia (la licencia MIT cubre solo el código) y cita a ENACOM como fuente. Quien redistribuya estos datos debe citarla también.
- Nombres de localidades: adaptados de [Georef](https://www.argentina.gob.ar/georef), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es).

Detalle en [docs/origen-de-los-datos.md](docs/origen-de-los-datos.md).
