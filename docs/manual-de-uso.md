# Manual de uso

Para quien ya instaló el normalizador y lo va a usar desde su código: qué funciones hay, qué trae cada campo del resultado y qué significa cada aviso.

Todo lo que se puede usar sale de `normalizador-telefonos-ar` (el archivo [`src/normalizer/index.ts`](../src/normalizer/index.ts)). Lo demás es interno y puede cambiar sin aviso.

## Funciones

### `enacomDesdeJson(json)`

Recibe el contenido de `datos/enacom_lookup.json` ya leído (`JSON.parse`) y devuelve `{ indLookup, indbloqData }`: las dos tablas que piden las demás funciones. Conviene armarlas una sola vez y reusarlas.

### `loadEnacom(url)`

Lo mismo, pero baja el JSON de una URL con `fetch`. Para el navegador. Devuelve una promesa.

### `normalizePhone(texto, indLookup, indbloqData, localidad?, provincia?, direccion?)`

Normaliza una celda. `texto` puede ser `null` o `undefined` (sale como `sin-telefono`).

Los tres últimos son opcionales y sirven solo cuando falta la característica: si la fila trae la localidad, la provincia o una dirección con la ciudad y la provincia separadas por comas, el normalizador puede proponer la característica en `sugerencia` (ver abajo). Nunca la agrega sola.

### `normalizeList(textos, indLookup, indbloqData)`

`normalizePhone` sobre cada elemento. Devuelve la lista de resultados en el mismo orden.

### `normalizeInBatches(textos, indLookup, indbloqData, opciones?)`

Lo mismo, en tandas, para listas grandes en el navegador: entre tanda y tanda cede el control para que la página no se trabe. Devuelve una promesa con la lista, o `null` si se canceló. Opciones:

| Opción                                     | Para qué                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `batchSize`                                | Números por tanda. 2000 por omisión.                                                        |
| `onProgress(hechos, total)`                | Se llama después de cada tanda.                                                             |
| `isCancelled()`                            | Si devuelve `true`, corta antes de la tanda siguiente.                                      |
| `localidades`, `provincias`, `direcciones` | Una lista por fila, alineada con `textos`. Lo mismo que los opcionales de `normalizePhone`. |
| `yieldToBrowser`                           | Cómo ceder el control. Para tests.                                                          |

### `esAvisoDeError(codigo)`

`true` si ese código de aviso es de los que dejan el resultado con error (ver la tabla de avisos).

### `SIN_TELEFONO`

La constante `'sin-telefono'`, el `tipo` de una celda vacía o con un relleno.

## Tipos de TypeScript

Para quien lo use desde TypeScript. En JavaScript no hace falta importarlos.

| Tipo                       | Qué es                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| `NormalizeResult`          | El resultado de `normalizePhone` (ver abajo).                                                       |
| `Tipo`                     | Los códigos posibles de `tipo` (ver abajo).                                                         |
| `Certeza`                  | `'Alta' \| 'Media' \| 'Baja' \| '-'`.                                                               |
| `Aviso`                    | Un aviso: `{ codigo, ...datos }`. Los datos de cada código están en las tablas de avisos.           |
| `CodigoAviso`              | Solo el código de un aviso, como `'quince-en-fijo'`.                                                |
| `EnacomData`               | Lo que devuelven `enacomDesdeJson` y `loadEnacom`: `{ indLookup, indbloqData }`.                    |
| `IndEntry`, `IndbloqEntry` | Una fila de cada tabla: la característica (`localidad`, `provincia`, `tipo`) y el bloque de ENACOM. |

## El resultado (`NormalizeResult`)

| Campo                    | Qué trae                                                                                                                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `original`               | El texto tal como llegó.                                                                                                                                                             |
| `e164`                   | El número en formato internacional, listo para importar: `+5493516443579`. Vacío si no hay nada para exportar. En una celda con varios números distintos, todos separados por `\|`.  |
| `normalizado`            | Casi siempre igual a `e164`. Difiere en un 0800 o 0810 con otro largo: ahí `normalizado` trae el número ordenado para mostrar y `e164` queda vacío, porque no es un número del plan. |
| `indicativo`             | La característica, sin 0: `351`. En un 0800, el prefijo (`0800`).                                                                                                                    |
| `localidad`, `provincia` | Las del bloque de ENACOM, o las de la característica si no hay bloque.                                                                                                               |
| `tipo`                   | Un código (ver abajo).                                                                                                                                                               |
| `certeza`                | `Alta`, `Media`, `Baja` o `-` (ver abajo).                                                                                                                                           |
| `error`                  | `true` si no hay número para exportar. El primer aviso dice por qué.                                                                                                                 |
| `avisos`                 | Lista de códigos que cuentan qué se hizo con el número (ver abajo). Vacía si no hay nada que contar.                                                                                 |
| `partes`                 | Solo en una celda con varios teléfonos: el resultado de cada uno, en el orden en que aparecen.                                                                                       |
| `sugerencia`             | Un número propuesto para que una persona lo confirme. No se exporta: `e164` queda vacío.                                                                                             |

### `tipo`

| Código                         | Qué quiere decir                                                                                                                                          |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fijo`                         | ENACOM asignó el bloque a telefonía fija.                                                                                                                 |
| `celular`                      | ENACOM asignó el bloque a servicio móvil. El E.164 lleva el 9.                                                                                            |
| `0800`, `0810`, `0600`, `0610` | Numeración nacional no geográfica.                                                                                                                        |
| `extranjero`                   | Número de otro país escrito con `+` o con `00`.                                                                                                           |
| `probable-extranjero`          | Sin `+` ni `00`, no se lee como argentino, tiene de 11 a 13 dígitos y es válido en otro país. Se exporta con `+`, pero lleva el aviso `verificar-a-mano`. |
| `sin-telefono`                 | La celda está vacía o trae un relleno (`s/n`, `0`, `-`). No es un error.                                                                                  |
| _(vacío)_                      | Error.                                                                                                                                                    |

Una celda con varios números distintos trae el tipo de cada uno, separados por `|` y en el mismo orden que `e164`: `celular | fijo`.

### `certeza`

- `Alta`: el número cae en un bloque de ENACOM y se leyó sin corregir nada dudoso.
- `Media`: se corrigió un error de carga (por ejemplo, la característica estaba atrás), se dedujo el 11, había un texto con dígitos después del número, el número trae un 15 pero el bloque es fijo, o la celda trae un rango. Conviene mirarlo.
- `Baja`: no hay bloque con qué confirmarlo.
- `-`: no hay número que calificar (error, sin teléfono o extranjero).

## Avisos

Cada aviso es un objeto con un `codigo` y, en algunos, datos extra. El tipo `Aviso` de TypeScript tiene la lista completa con sus campos.

### Errores

Abren la lista de avisos de un resultado con `error: true`.

| Código                     | Datos                               | Qué pasó                                                                                     |
| -------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------- |
| `muy-corto`                |                                     | Menos dígitos que cualquier número, o 3 dígitos que no son un servicio, como 123.            |
| `numero-de-servicio`       |                                     | Un servicio de 3 dígitos que existe, como 911, 107 o 144. No es un teléfono para guardar.    |
| `no-es-telefono`           |                                     | No parece un teléfono.                                                                       |
| `varios-en-el-campo`       |                                     | Varios números que no se pudieron separar.                                                   |
| `todos-iguales`            |                                     | Todos los dígitos son iguales.                                                               |
| `patron-repetido`          |                                     | Un grupo de dígitos repetido, típico de un relleno.                                          |
| `notacion-cientifica`      |                                     | Excel lo convirtió en `3.51E+09` y se perdieron dígitos.                                     |
| `parece-fecha`             |                                     | Es una fecha.                                                                                |
| `falta-caracteristica`     |                                     | Un número local sin característica que no se puede deducir.                                  |
| `empieza-con-0-o-1`        |                                     | El número local empieza con 0 o 1, y ninguno empieza así.                                    |
| `nacional-incompleto`      | `prefijo`                           | Un 0800 o similar con menos de 7 dígitos después.                                            |
| `indicativo-no-reconocido` | `digitos`                           | No empieza con ninguna característica de ENACOM.                                             |
| `longitud-inusual`         | `tiene`, `espera`, `caracteristica` | Tiene más o menos dígitos de los que van con esa característica.                             |
| `no-figura`                | `numero`                            | Se lee bien, pero no cae en ningún bloque de ENACOM. El número armado queda en `sugerencia`. |
| `no-encaja`                | `caracteristica`                    | En una celda con varios, un número corto que no encaja con la característica del anterior.   |

### Formatos mal escritos que se corrigieron

| Código                         | Qué estaba mal                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `repetida`                     | La característica escrita dos veces.                                                                                |
| `area-de-mas`                  | Sobraba el campo de característica: el número ya traía la suya.                                                     |
| `quince-adelante`              | El 15 estaba delante de la característica.                                                                          |
| `cero-sobrante`                | Un 0 de más antes del número.                                                                                       |
| `doble-cero`                   | Un 0 de más antes de la característica (`00351…`).                                                                  |
| `gratuito-de-mas`              | Una característica delante de un 0800 o similar.                                                                    |
| `digito-de-mas`                | La característica tenía un dígito de más.                                                                           |
| `nueve-despues`                | El 9 de celular estaba después de la característica.                                                                |
| `invertidos`                   | La característica estaba después del número. No se prueba con `xx xxxx xxxx` ni `xxx xxx xxxx`: ahí va adelante.    |
| `caracteristica-vieja`         | Una característica que cambió con la Resolución 25/2011.                                                            |
| `regla` (`regla`: `R1` a `R4`) | Una corrección sobre los dígitos: 54 repetido (R1), 9 repetido (R2), 0 de más en un fijo (R3) o en un celular (R4). |

### Cómo se leyó

| Código                       | Datos            | Qué quiere decir                                                                                                                                              |
| ---------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `codigo-pais`                | `prefijo`        | Traía el código de Argentina (`+54`, `0054`, `054` o `54`).                                                                                                   |
| `cero-inicial`               |                  | Traía el 0 de larga distancia.                                                                                                                                |
| `celular-9`                  |                  | Traía el 9 de celular internacional.                                                                                                                          |
| `celular-15`                 |                  | Traía el 15 de celular.                                                                                                                                       |
| `doble-9-y-15`               |                  | Traía el 9 y el 15 a la vez.                                                                                                                                  |
| `quince-sin-caracteristica`  |                  | Un 15 sin característica: se leyó como del 11.                                                                                                                |
| `otra-lectura`               | `numero`         | Los mismos dígitos también pueden ser otro número argentino (`numero`): conviene confirmarlo. También sale con un `+` sin el 54 que no existe en ningún país. |
| `caracteristica-11-inferida` |                  | 8 dígitos sin característica que caen en un bloque del 11. Certeza Media como mucho.                                                                          |
| `quince-en-fijo`             |                  | Traía 15, pero ENACOM registra el bloque como fijo: sale como fijo, con certeza Media.                                                                        |
| `posible-redondeo`           |                  | 12 o 13 dígitos solos que terminan en 00000: puede ser un número que Excel redondeó (`5,49115E+12`). Certeza Media como mucho.                                |
| `interno`                    | `internos`       | Traía un interno, que no forma parte del número.                                                                                                              |
| `texto-aparte`               | `texto`          | Después del número había un texto con otros dígitos (`de 9 a 18`), que no se usa. Certeza Media como mucho.                                                   |
| `rango`                      | `hasta`          | Un rango (`… al 99`): se exporta el primero.                                                                                                                  |
| `heredada`                   | `caracteristica` | En una celda con varios, un número corto tomó la característica del anterior.                                                                                 |
| `numero-nacional`            | `prefijo`        | Un 0800, 0810, 0600 o 0610.                                                                                                                                   |
| `nacional-con-otro-largo`    | `prefijo`        | Un 0800 o similar con más de los 7 dígitos del plan. No se exporta.                                                                                           |
| `varios`                     | `cantidad`       | La celda trae varios teléfonos: cada uno está en `partes`.                                                                                                    |
| `sin-telefono`               |                  | La celda no trae un teléfono.                                                                                                                                 |

### Del exterior

| Código                 | Datos             | Qué quiere decir                                                                             |
| ---------------------- | ----------------- | -------------------------------------------------------------------------------------------- |
| `extranjero`           | `prefijo`, `pais` | El código de país y, si está en la tabla, su nombre.                                         |
| `extranjero-verificar` |                   | No se controla contra la numeración de ese país: conviene mirarlo.                           |
| `libphonenumber`       | `valido`, `tipo`  | Lo que dice la librería libphonenumber-js de ese número.                                     |
| `probable-extranjero`  | `prefijo`, `pais` | Sin `+` ni `00`, no se lee como argentino, tiene de 11 a 13 dígitos y es válido en ese país. |
| `posible-extranjero`   | `prefijo`, `pais` | Acompaña a `longitud-inusual`: el número podría ser de ese país.                             |
| `verificar-a-mano`     |                   | Hay que mirarlo antes de usarlo.                                                             |

### Sugerencias

Van con un resultado sin exportar. El número propuesto está en el aviso y en `sugerencia`.

| Código                 | Datos                      | Qué propone                                                            |
| ---------------------- | -------------------------- | ---------------------------------------------------------------------- |
| `sugerencia-localidad` | `caracteristica`, `numero` | La característica de la localidad de la fila.                          |
| `sugerencia-provincia` | `caracteristica`, `numero` | La única característica posible de la provincia de la fila.            |
| `sugerencia-cuatro`    | `numero`                   | Un número de antes de 1999 al que le falta el 4 que se agregó ese año. |
