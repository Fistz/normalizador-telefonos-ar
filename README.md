# Normalizador de teléfonos argentinos

> Normalizes Argentine phone numbers to E.164 and tells landlines from mobiles, using ENACOM's public numbering plan. Docs are in Spanish.

Trabajo en ventas, y las listas de contactos suelen traer teléfonos escritos de cualquier forma: con un 15, sin característica, dos en la misma celda. Antes de cargarlas en un CRM o en WhatsApp hay que ordenarlas. Para eso hice este normalizador.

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

## Lo que aprendí

**El orden puede engañar.** `644-xxxx 0351` es un celular de Córdoba con la característica escrita al final. Leído de izquierda a derecha, el normalizador lo tomaba como un número de otro país. Ahora reconoce que las partes están invertidas.

**Cómo está escrito no dice qué es.** Alguien puede anotar un 15, como si fuera un celular, en un número que ENACOM registra como fijo. En vez de elegir en silencio, el normalizador lo devuelve con certeza Media y avisa que conviene revisarlo.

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

## Documentos

Para usar el normalizador alcanza con este README y el manual de uso.

| Documento                                          | Qué responde                                                                     |
| -------------------------------------------------- | -------------------------------------------------------------------------------- |
| [Manual de uso](docs/manual-de-uso.md)             | Qué funciones hay, qué devuelven y qué significa cada aviso.                     |
| [Origen de los datos](docs/origen-de-los-datos.md) | De dónde salen los datos, qué límites tienen y cómo se actualizan.               |
| [Prueba de calidad](docs/prueba-de-calidad.md)     | Cómo se comprueba que lee bien, con los resultados y los casos que falla.        |
| [`CONTRIBUTING.md`](CONTRIBUTING.md)               | Cómo reportar un número mal leído, proponer un cambio y qué hay en cada carpeta. |
| [`LICENSE`](LICENSE)                               | El permiso legal para usar el código.                                            |

## Licencia y atribuciones

El código tiene licencia [MIT](LICENSE): se puede usar, modificar y redistribuir, también con fines comerciales, manteniendo el aviso de autoría.

Los datos de `datos/` vienen de fuentes públicas:

- Numeración y asignaciones: [ENACOM](https://www.enacom.gob.ar). ENACOM publica esta información en su sitio, pero no le asigna una licencia ni términos de uso: ni la página [Asignaciones a la fecha](https://www.enacom.gob.ar/asignaciones-a-la-fecha_p445) ni sus fichas en datos.gob.ar indican una (revisado el 2026-12-16). Por eso este repo no la relicencia (la licencia MIT cubre solo el código) y cita a ENACOM como fuente. Quien redistribuya estos datos debe citarla también.
- Nombres de localidades: adaptados de [Georef](https://www.argentina.gob.ar/georef), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.es).

Detalle en [docs/origen-de-los-datos.md](docs/origen-de-los-datos.md).
