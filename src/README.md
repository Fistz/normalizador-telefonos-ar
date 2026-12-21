# El código

- `normalizer/` es el normalizador: lo único que recibe quien lo instala.
- `evaluacion/` es la [prueba de calidad](../docs/prueba-de-calidad.md) que lo mide.
- `documentos.test.ts` controla que los documentos coincidan con el código y que cada archivo esté explicado.

Los archivos terminados en `.test.ts` son pruebas automáticas y están al lado del código que prueban. Se corren con `npm run test:run`.

## El camino de un teléfono

1. `normalize.ts` recibe el texto. Descarta las fechas, separa los renglones y prueba si trae una característica vieja o escrita al final.
2. `leer-tal-cual.ts` lo lee como vino. Reconoce celdas vacías, varios números, 0800 y extranjeros.
3. `leer-argentino.ts` busca el bloque de ENACOM. De ahí salen el tipo, la localidad y la certeza.
4. Si no se pudo leer, `normalize.ts` prueba las correcciones de `formatos.ts` y vuelve a leer.
5. Si tampoco sirve, `varios-numeros.ts` prueba partirlo en dos o más números.
6. Si nada funciona, sale con error. `sugerencias.ts` puede proponer un número para que lo revise una persona.

## `normalizer/`: el normalizador

| Archivo                   | Qué hace                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------- |
| `index.ts`                | La puerta de entrada: lista lo que se puede usar desde afuera.                         |
| `normalize.ts`            | La función principal, `normalizePhone`. Decide en qué orden se prueba cada lectura.    |
| `batch.ts`                | Normaliza listas enteras, de una vez o por tandas.                                     |
| `enacom.ts`               | Carga la copia de ENACOM.                                                              |
| `types.ts`                | La forma de los datos: qué campos tiene un resultado.                                  |
| `avisos.ts`               | La lista de avisos posibles.                                                           |
| `formato-de-entrada.ts`   | Reconoce fechas y limpia lo que agrega un programa, como el `.0` de Excel.             |
| `leer-tal-cual.ts`        | Lee el texto como vino, sin corregir errores de escritura.                             |
| `leer-argentino.ts`       | Lee un número argentino: 54, 9, 0, 15, bloque y certeza.                               |
| `leer-extranjero.ts`      | Lee un número de otro país escrito con `+` o `00`.                                     |
| `extranjeros.ts`          | Le pregunta a la librería libphonenumber-js si un número extranjero es válido.         |
| `constants.ts`            | Los códigos de país.                                                                   |
| `numeros-nacionales.ts`   | Lee los 0800, 0810, 0600 y 0610.                                                       |
| `numeros-de-servicio.ts`  | La lista de números de 3 dígitos, como 911 o 107.                                      |
| `varios-numeros.ts`       | Separa las celdas que traen más de un teléfono.                                        |
| `corrections.ts`          | Cuatro correcciones sobre los dígitos, como un 54 repetido.                            |
| `formatos.ts`             | Corrige la característica repetida, con un dígito de más o escrita al final.           |
| `caracteristica-vieja.ts` | Actualiza las características que cambiaron con la Resolución 25/2011.                 |
| `rescates.ts`             | Vuelve a leer el número con la característica vieja, atrás, o con el 9 fuera de lugar. |
| `sugerencias.ts`          | Propone un número para revisar cuando falta la característica.                         |
| `resultado.ts`            | Preguntas sobre un resultado, como si se pudo leer o si se puede exportar.             |
| `helpers.ts`              | Funciones chicas que usan los demás, como sacar el interno.                            |

### Ayudas para las pruebas

| Archivo                  | Qué hace                                                                    |
| ------------------------ | --------------------------------------------------------------------------- |
| `enacom-para-pruebas.ts` | Agrega bloques que no existen, para probar con números que no son de nadie. |
| `numeros-de-prueba.ts`   | Detecta si un número escrito en el repo podría ser de alguien.              |
| `avisos-para-pruebas.ts` | Junta los avisos de una celda con varios números.                           |

### Pruebas

| Archivo                         | Qué prueba                                                            |
| ------------------------------- | --------------------------------------------------------------------- |
| `normalize.test.ts`             | Los casos básicos: entradas inválidas, números argentinos y 0800.     |
| `normalize.enacom.test.ts`      | Que el bloque de ENACOM le gane al 15, y la provincia de cada pueblo. |
| `casos-dificiles.test.ts`       | Sugerencias, números repetidos, internos y otras celdas raras.        |
| `escrituras-habituales.test.ts` | Formas comunes de cargar teléfonos a mano.                            |
| `quince-y-nueve.test.ts`        | El 15 y el 9 de los celulares.                                        |
| `pegados.test.ts`               | Dígitos de más o características viejas sin separar.                  |
| `formatos-mal-escritos.test.ts` | Las correcciones de `formatos.ts`.                                    |
| `caracteristica-vieja.test.ts`  | Las características que cambiaron.                                    |
| `varios-numeros.test.ts`        | Las celdas con más de un teléfono.                                    |
| `rellenos.test.ts`              | Las celdas sin teléfono, como `s/n` o `0`.                            |
| `fechas.test.ts`                | Que una fecha no se lea como un teléfono.                             |
| `formato-de-programa.test.ts`   | Lo que agregan programas como Excel.                                  |
| `largo-y-exterior.test.ts`      | Números con dígitos de más o de menos, de otros países y de servicio. |
| `libphonenumber.test.ts`        | La lectura de números extranjeros.                                    |
| `batch.test.ts`                 | Las listas por tandas.                                                |
| `helpers.test.ts`               | Las funciones chicas de `helpers.ts`.                                 |
| `fuzz.test.ts`                  | Miles de textos al azar: ninguno tiene que romper el normalizador.    |
| `enacom-data.test.ts`           | Que la copia de ENACOM esté completa y con los nombres bien escritos. |
| `copia-enacom.test.ts`          | Que nadie vuelva a una copia vieja de ENACOM.                         |
| `numeros-de-prueba.test.ts`     | Que ningún teléfono escrito en el repo pueda ser de alguien.          |

## `evaluacion/`: la prueba de calidad

| Archivo              | Qué hace                                                                    |
| -------------------- | --------------------------------------------------------------------------- |
| `informe.ts`         | Corre todo y arma el informe.                                               |
| `copia.ts`           | Carga la copia de ENACOM.                                                   |
| `azar.ts`            | El sorteo que da siempre los mismos números.                                |
| `muestra.ts`         | Arma números a partir de los bloques de ENACOM.                             |
| `invariantes.ts`     | Escribe cada número de 24 formas y controla que den lo mismo.               |
| `banco.ts`           | Los casos difíciles.                                                        |
| `evaluacion.test.ts` | Falla si un resultado empeora o si el documento no coincide con el informe. |
