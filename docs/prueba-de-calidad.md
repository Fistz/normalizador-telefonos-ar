# Prueba de calidad

Cómo se comprueba que el normalizador lee bien los teléfonos, qué resultado da y en qué casos falla.

## Cómo funciona

Es un examen con las respuestas ya sabidas:

1. Un programa elige bloques de la copia de ENACOM y arma un número inventado en cada uno. Como sabe de qué bloque salió, sabe cuál es la respuesta correcta.
2. Escribe ese número de muchas formas: con 0, con 15, con +54, con guiones, con errores comunes.
3. Le pasa cada versión al normalizador y compara la respuesta.

También le pasa cosas que **no** tiene que aceptar, como números incompletos, texto suelto o bloques que no existen.

Los números se eligen al azar, pero el sorteo siempre arranca del mismo valor (la _semilla_). Por eso cualquiera que la corra obtiene los mismos casos y los mismos resultados:

```bash
npm run eval
```

El código está en `src/evaluacion/`.

## Por qué no hay un porcentaje de precisión

Para calcularlo haría falta una lista de teléfonos reales revisada a mano. Esas listas tienen errores propios, y no se podría saber si falló la lista o el normalizador.

## Qué da por bueno

- **Lee bien** si devuelve el número y el tipo del bloque del que salió.
- **Se abstiene** si no puede decidir y no devuelve ningún número argentino para importar.
- **Comete una violación** si devuelve un número cuyo bloque no existe. Tiene que haber siempre cero.

## En qué casos falla o duda

Entre paréntesis está la fila de los resultados del final donde se ve cada caso.

1. **Característica vieja, toda pegada** (`vieja-pegada`). Algunas características cambiaron con la Resolución 25/2011. Si vienen pegadas al número y los mismos dígitos forman un número vigente, gana el vigente, con certeza Media y el aviso `otra-lectura` que muestra la otra opción.
2. **Un 0 de más pegado a la característica** (`doble-cero-pegado`). `00` es también el prefijo para llamar al exterior. Si lo que sigue es un número válido de otro país, queda como extranjero. Si sin ese 0 es un número argentino, el aviso `otra-lectura` lo muestra.
3. **Extranjeros escritos sin `+` ni `00`** (`extranjero-sin-mas`). No hay forma segura de reconocerlos: `34` es España, pero también el comienzo de características argentinas como la 341 y la 342. Alguno puede salir como un número argentino.
4. **Ocho dígitos sin característica** (`local-8`). Se leen como del 11 (AMBA) si ese bloque existe, porque es la única característica con números de 8 dígitos. Salen con certeza Media y el aviso `caracteristica-11-inferida`.
5. **La certeza puede bajar aunque el número esté bien.** Un 15 delante de la característica, o en un número que ENACOM registra como fijo, da el mismo número con certeza Media en vez de Alta.
6. **La tabla de características viejas no se controla acá.** Sale de la Resolución 25/2011 y hay que compararla con la norma.

## Resultados

Es lo que imprime `npm run eval`. Una prueba automática falla si este texto no coincide con el resultado real. No se edita a mano: `npm run eval -- --escribir` lo actualiza.

- **Muestra e invariancia:** 240 números escritos de 24 formas correctas son 5760 lecturas. Cuenta cuántas dieron el mismo número y el mismo tipo.
- **Banco:** los casos difíciles, una fila por cada clase. `lectura` cuenta los números bien leídos, `tipo` los tipos correctos, `tipo si lee` los tipos correctos entre los bien leídos y `abstención` las veces que hizo bien en no devolver un número. Un guion quiere decir que esa cuenta no se aplica.

```
Copia de ENACOM: 2026-11-05
Semilla de la muestra: 0x0c0a11a5
Semilla del banco: 0x5eed2026
Muestra: 240 números, 40 por estrato
  amba-fijo: 40 (AMBA y CABA, característica 11, fijo)
  amba-cel: 40 (AMBA y CABA, característica 11, celular)
  interior-3-fijo: 40 (Interior, característica de 3, fijo)
  interior-3-cel: 40 (Interior, característica de 3, celular)
  interior-4-fijo: 40 (Interior, característica de 4, fijo)
  interior-4-cel: 40 (Interior, característica de 4, celular)
Variantes cerradas: 24
Invariancia: 5760/5760
Certeza distinta, con el mismo E.164 y el mismo tipo: 1921
  certeza (15) adelante: 240
  certeza 15 adelante: 240
  certeza 15 con guiones pegados: 240
  certeza 15 con puntos pegados: 240
  certeza 15 pegado: 240
  certeza +54 9: 120
  certeza +549: 120
  certeza 15 con guion: 120
  certeza 15 y +54 9: 120
  certeza con 15: 120
  certeza puntos y 15: 120
  certeza pegado: 1
Violaciones de bloque: 0
Banco:
  vieja-separada | casos 32 | lectura 32/32 | tipo 32/32 | tipo si lee 32/32 | abstención — | violaciones 0
  vieja-pegada | casos 32 | lectura 28/32 | tipo 29/32 | tipo si lee 28/28 | abstención — | violaciones 0
  vieja-con-15 | casos 32 | lectura 32/32 | tipo 32/32 | tipo si lee 32/32 | abstención — | violaciones 0
  quince-adelante | casos 32 | lectura 32/32 | tipo 32/32 | tipo si lee 32/32 | abstención — | violaciones 0
  quince-pegado | casos 32 | lectura 32/32 | tipo 32/32 | tipo si lee 32/32 | abstención — | violaciones 0
  cero-en-abonado | casos 32 | lectura 32/32 | tipo 32/32 | tipo si lee 32/32 | abstención — | violaciones 0
  cero-tras-pais | casos 32 | lectura 32/32 | tipo 32/32 | tipo si lee 32/32 | abstención — | violaciones 0
  cero-atras | casos 32 | lectura 32/32 | tipo 32/32 | tipo si lee 32/32 | abstención — | violaciones 0
  doble-cero-separado | casos 32 | lectura 32/32 | tipo 32/32 | tipo si lee 32/32 | abstención — | violaciones 0
  doble-cero-pegado | casos 32 | lectura 27/32 | tipo 27/32 | tipo si lee 27/27 | abstención — | violaciones 0
  interno | casos 32 | lectura 32/32 | tipo 32/32 | tipo si lee 32/32 | abstención — | violaciones 0
  varios | casos 32 | lectura 32/32 | tipo 32/32 | tipo si lee 32/32 | abstención — | violaciones 0
  sufijo | casos 32 | lectura 32/32 | tipo 32/32 | tipo si lee 32/32 | abstención — | violaciones 0
  nacional | casos 32 | lectura 32/32 | tipo 32/32 | tipo si lee 32/32 | abstención — | violaciones 0
  nacional-incompleto | casos 32 | lectura — | tipo — | tipo si lee — | abstención 32/32 | violaciones 0
  extranjero | casos 8 | lectura 8/8 | tipo 8/8 | tipo si lee — | abstención — | violaciones 0
  extranjero-sin-mas | casos 32 | lectura — | tipo 7/32 | tipo si lee — | abstención 31/32 | violaciones 0
  ambiguo | casos 32 | lectura — | tipo — | tipo si lee — | abstención 32/32 | violaciones 0
  no-asignado | casos 32 | lectura — | tipo — | tipo si lee — | abstención 32/32 | violaciones 0
  basura | casos 33 | lectura — | tipo — | tipo si lee — | abstención 33/33 | violaciones 0
  cientifica | casos 32 | lectura — | tipo — | tipo si lee — | abstención 32/32 | violaciones 0
  cientifica-sin-signo | casos 32 | lectura — | tipo — | tipo si lee — | abstención — | violaciones 0
    abstenido 32, nota de notación científica 32
  local-8 | casos 32 | lectura — | tipo — | tipo si lee — | abstención — | violaciones 0
    abstenido 6, exporta geográfico 26, exportado como AMBA 26
  truncado | casos 32 | lectura — | tipo — | tipo si lee — | abstención — | violaciones 0
    abstenido 32, en las 18 zonas 5
  inventado | casos 32 | lectura — | tipo — | tipo si lee — | abstención — | violaciones 0
    abstenido 29, extranjero 3
Lectura, categorías con E.164 esperado: 447/456
Lectura de bloque ENACOM (incluye los patrones que hoy fallan): 407/416
Tipo de bloque ENACOM, sobre todos los casos: 408/416
Tipo de bloque ENACOM, cuando el E.164 ya coincidió: 407/407
Tipo de numeración nacional (0800/0810): 32/32
Tipo extranjero: 15/40
Abstención, donde se espera no exportar un geográfico: 192/193
```

### Qué es cada fila del banco

| Fila                                              | Qué se le pasa                                                                |
| ------------------------------------------------- | ----------------------------------------------------------------------------- |
| `vieja-separada`, `vieja-pegada`, `vieja-con-15`  | Una característica anterior a la Resolución 25/2011: aparte, pegada o con 15. |
| `quince-adelante`, `quince-pegado`                | El 15 antes de la característica, con espacio o sin espacio.                  |
| `cero-en-abonado`, `cero-tras-pais`, `cero-atras` | Un 0 de más: antes del número local, después de +54 o al final.               |
| `doble-cero-separado`, `doble-cero-pegado`        | Un 0 de más delante del 0 de la característica, con espacio o sin espacio.    |
| `interno`                                         | Un número con interno.                                                        |
| `varios`, `sufijo`                                | Dos números en la misma celda, el segundo completo o abreviado (`/57`).       |
| `nacional`, `nacional-incompleto`                 | Un 0800 o 0810 completo, o al que le faltan dígitos.                          |
| `extranjero`, `extranjero-sin-mas`                | Un número de otro país, con `+` o `00`, o sin ellos.                          |
| `ambiguo`                                         | Un número sin característica, que no se puede saber de dónde es.              |
| `no-asignado`                                     | Un número bien escrito de un bloque que no existe.                            |
| `basura`                                          | Texto suelto, celdas vacías y errores de Excel.                               |
| `cientifica`, `cientifica-sin-signo`              | Un número que Excel convirtió en algo como `3.51E+09`.                        |
| `local-8`                                         | Ocho dígitos sin característica.                                              |
| `truncado`                                        | Un número al que le falta el último dígito.                                   |
| `inventado`                                       | Dígitos al azar.                                                              |
