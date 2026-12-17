# Evaluación

Esta suite no modifica `src/normalizer`. La copia de ENACOM es la del repo, del 2026-11-05.

Para repetirla, desde la raíz del repo:

```bash
npm run eval
```

Imprime el bloque de abajo y, además, un ejemplo de cada fila que no dio lo esperado. `npm run test:run` vuelve a correr la suite y falla si este documento no cita ese bloque tal cual, si una invariante del conjunto cerrado se rompe, o si aparece un número exportado fuera de bloque.

El código está en `src/evaluacion/`. El comando es `scripts/evaluacion.ts`. No lee CSV externos: el banco se arma desde `datos/enacom_lookup.json` con dos semillas fijas.

## Qué promete y qué no

El normalizador promete tres cosas, y las tres se pueden mirar en esta suite:

1. Llevar a E.164 un número argentino cuando la forma escrita y la copia de ENACOM alcanzan para decidir el bloque.
2. Asignar el tipo según ese bloque: fijo o celular como lo registró ENACOM, y 0800 u 0810 según el plan de numeración nacional. Un extranjero escrito con `+` o con `00` queda como extranjero, sin fijo ni celular.
3. No exportar como válido un número geográfico argentino cuyo bloque no está en la copia. Válido, acá, quiere decir `error: false` y un E.164 para importar. Una sugerencia con el E.164 vacío no se exporta: es para que alguien la mire.

No promete:

- Que la línea exista hoy, que atienda, o que tenga WhatsApp. El tipo `celular` quiere decir que ENACOM asignó el bloque a servicio móvil. El link de WhatsApp sale de ese dato: no hay una consulta a WhatsApp ni a la red.
- Que el tipo coincida con el uso actual si el bloque cambió después de la copia, o si alguien escribió un 15 en un fijo. En ese caso el bloque gana: se exporta como fijo, sin el 9, con certeza Media y el aviso `quince-en-fijo`.
- Separar la Ciudad de Buenos Aires del resto del AMBA. Las dos usan la característica 11 y la copia nombra la localidad como AMBA.
- Un porcentaje único de "precisión".

## Por qué no un solo porcentaje

Una base pública etiquetada a mano, como las de los mapas abiertos, mezcla errores de carga, tipos desactualizados y características viejas escritas como si fueran las de hoy. Un porcentaje contra esas etiquetas no se puede auditar: no se sabe qué parte es de la base y qué parte es de la herramienta, y nadie más puede repetirlo sin la misma base.

Acá el oráculo se construye. Para la lectura, el número sale de un bloque real y se lo vuelve a escribir de una forma conocida: el E.164 esperado es el de ese bloque. Para la abstención, el caso no tiene un bloque que exportar (está truncado, es basura, el bloque no existe, o es notación científica). Cada tarea tiene su cuenta. Las sumas del final del bloque están para no tener que sumar las filas a mano. No son un puntaje para publicar: la de lectura junta filas que la regla cubre con filas que hoy no cubre.

## Cómo está armada

### Muestra

240 números, 40 por estrato, semilla `0x0c0a11a5`. Los estratos son la característica 11 (CABA y AMBA, que la copia no separa), el interior con característica de 3 y el de 4, y en cada uno fijos y celulares. El abonado que completa el bloque sale de la clave del bloque y de una sal. Si esa cola cae en un bloque más largo, se prueba otra sal: el número tiene que seguir siendo del bloque elegido.

### Invariantes

Sobre cada número se escriben 24 variantes y se compara el E.164 y el tipo con los del bloque. Entran el 0 de discado, el 15 separado por un espacio, `+54`, `+54 9`, `0054`, guiones, puntos, paréntesis y espacios, también combinados (`+54 9` con 15, 15 antes de la característica). También entran tres escrituras del 15 pegado, sin espacio (`1511…`, `15-11-…`, `15.11.…`): son el mismo número, con la certeza en Media. La certeza no entra en la invariante: puede bajar y el número seguir siendo el mismo.

### Seguridad

Se revisa cada salida de la muestra y del banco. Si hay un E.164 geográfico argentino (no un 0800, 0810, 0600 ni 0610) y el bloque de 8, 7 o 6 dígitos no está en la copia, es una violación. En esta corrida hay 0.

La abstención mira otra cosa: casos en los que no corresponde exportar un geográfico. Un rescate que cae en un bloque real no es una violación, pero tampoco es una abstención. Las filas lo separan.

### Banco

Semilla `0x5eed2026`, independiente de la muestra. Cada categoría tiene su propia serie derivada de esa semilla, así que agregar una fila no corre a las demás. Los extranjeros con `+` y la basura son listas fijas, no un sorteo: están en `banco.ts` para poder leerlas.

| Columna     | Qué cuenta                                                                     |
| ----------- | ------------------------------------------------------------------------------ |
| lectura     | El E.164 es el del bloque (o el del plan, en 0800/0810 y extranjeros con `+`). |
| tipo        | El tipo es el del bloque de ENACOM, el del prefijo nacional, o "extranjero".   |
| tipo si lee | El tipo, solo entre los casos cuyo E.164 ya coincidió.                         |
| abstención  | No se exportó un geográfico.                                                   |
| violaciones | Se exportó un geográfico cuyo bloque no está en la copia.                      |

Un guión quiere decir que esa columna no aplica a la fila.

## Resultados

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
Certeza distinta, con el mismo E.164 y el mismo tipo: 1920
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
  extranjero-sin-mas | casos 32 | lectura — | tipo 20/32 | tipo si lee — | abstención 31/32 | violaciones 0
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
    abstenido 26, extranjero 6
Lectura, categorías con E.164 esperado: 447/456
Lectura de bloque ENACOM (incluye los patrones que hoy fallan): 407/416
Tipo de bloque ENACOM, sobre todos los casos: 408/416
Tipo de bloque ENACOM, cuando el E.164 ya coincidió: 407/407
Tipo de numeración nacional (0800/0810): 32/32
Tipo extranjero: 28/40
Abstención, donde se espera no exportar un geográfico: 192/193
```

## Cómo leer las filas

Cuando el E.164 del bloque coincide, el tipo de ENACOM coincide en los 407 casos. No apareció un número bien leído con el tipo equivocado. El 408/416 del tipo cuenta uno más: un caso de característica vieja pegada que se leyó como otro número vigente, con el mismo rótulo. Está abajo.

Estas filas dieron el E.164 y el tipo esperados en todos los casos:

- Característica vieja de la Res. 25/2011 escrita aparte del abonado, también con 15 (`vieja-separada`, `vieja-con-15`).
- 15 antes de la característica, con un espacio (`quince-adelante`) y pegado, sin espacio (`quince-pegado`).
- Un 0 de más antes del abonado, después de `+54`, o suelto al final; y un doble 0 separado por un espacio.
- La notación científica, con signo o sin signo: no se exporta y el aviso `notacion-cientifica` dice que es de Excel.
- Interno (`int`, `interno`, `x`, `anexo`): el E.164 no lleva esos dígitos y el aviso `interno` dice cuál es.
- Dos números en la misma celda (`/`, `y`, o un salto de línea) y un segundo número abreviado (`/57`).
- 0800 y 0810 de 7 dígitos, también con una característica geográfica de más adelante o con `+54`.
- Extranjeros con `+` o con `00`: 8 casos de la lista fija.

La suma 447/456 no es una precisión. Le restan 9 lecturas de dos patrones donde la escritura es ambigua: la característica vieja pegada (4 de 32) y el doble 0 pegado (5 de 32). 4 + 5 = 9, y 416 − 9 = 407 en la lectura de bloque; más 32 nacionales y 8 extranjeros dan 447.

El 15 pegado (`1511…`, `15-11-…`, `15.11.…`) se lee como el número argentino del bloque, con el tipo de ENACOM y la certeza en Media, igual que `15 11…`. En la muestra son 720 escrituras, las 720 dentro de la invariante. Un número de EE.UU. o Canadá no entra: `1-212-555-0199`, `1-800-…` y `+1 …` siguen como extranjeros. Tienen 11 dígitos, o traen `+`; el 15 argentino pegado son 12.

Los 32 números a los que se les borró el último dígito se abstienen. Cinco caían en las 18 zonas de la Res. 25/2011 (`en las 18 zonas 5`). Ahí, la característica nueva con un abonado de 6 dígitos puede ser un número viejo, al que hay que anteponerle un 4, o un número de ahora cortado. Si esos 9 dígitos ya caen en un bloque, se abstiene: anteponer el 4 devolvería otro teléfono. Si no caen en ninguno, se sigue migrando. La característica vieja de 4 dígitos, escrita aparte, con o sin 15 y separada por espacio o guion, no pasa por ese filtro: sigue en 32/32. Lo que no se migra es la forma con la característica nueva y 6 dígitos cuando esos dígitos ya son el principio de un bloque: no se distingue de un truncado.

## Límites conocidos

No se corrigen. Están medidos con los números de esta corrida.

1. **La certeza no es invariante.** En 1920 de 5760 escrituras el E.164 y el tipo no cambian, y la certeza baja de Alta a Media. Son dos mecanismos. En un bloque fijo, el 15 o el `+54 9` no convierten el número en celular: queda fijo, sin el 9, en Media (120 fijos × 6 variantes = 720). El 15 escrito antes de la característica, con espacio o pegado, pasa por un rescate que deja la certeza en Media en los 240 números (× 5 variantes = 1200): `15 11…`, `(15) 11…`, `1511…`, `15-11-…` y `15.11.…`. 720 + 1200 = 1920.

2. **La característica vieja pegada se actualiza solo si no es un número vigente.** Escrita aparte del abonado, 32/32, también con 15. Pegada, sin separador (`03783 42xxxx` escrito `0378342xxxx`), 28/32: si los dígitos juntos no forman un número de ahora, se separa la característica vieja y se actualiza, con el aviso `caracteristica-vieja` (Res. 25/2011) y certeza Media. Los 4 que faltan son de Bell Ville (3534), Tartagal (3875) y San Pedro de Jujuy (3884), donde no se agregó el 4: `03875 71xxxx` también es un celular vigente de Salta (bloque 387 571), y `03534 43xxxx` uno de Villa María (bloque 353 443). Con todo junto no hay forma de distinguirlos, y la lectura vigente gana: no se cambia un número que ENACOM confirma. Por eso el tipo da 29/32 (uno coincide de casualidad) y el E.164 28/32.

3. **El doble 0 pegado a la característica se saca si no es un número del exterior.** `0011 6925xxxx` se lee como `011 6925xxxx` (27/32), con el aviso `doble-cero`. `00 11 6925xxxx`, con un espacio, 32/32. Los 5 que faltan empiezan con un prefijo de otro país que la librería da por válido (`003547…` es Islandia, `003585…` Finlandia): con `00`, el número se escribió como internacional, y queda como extranjero. Un solo 0 de más, en el abonado o después de `+54` o suelto atrás, 32/32 en cada forma.

4. **Sin el `+`, un extranjero no está decidido.** De 32 cadenas armadas con prefijo de otro país y sin `+` ni `00`, 20 quedan como probable extranjero y 31 no se exportan como geográfico argentino. Las que empiezan con 4 (Reino Unido, Alemania) no se marcan como extranjeras: un abonado argentino suele empezar con 4, y la regla no adivina. `351…` choca con Córdoba y `34…` con características argentinas que empiezan igual; en general eso da error de largo. La excepción de esta corrida es una cadena como `342066xxxxx`: se le saca un 0 del medio y sale un celular de Santa Fe (`+54 9 342 66xx xxxx`). Queda así a propósito. España no tiene números que empiecen con `34 2`, así que la cadena no es un número español válido, y leerla como argentina es razonable. No sacar el 0 cuando la cadena empieza con el código de otro país dejaría sin exportar muchos números argentinos legítimos (el 1 de EE.UU. choca con el 11, el 34 de España con la 341 y la 342). Sin `+` o `00`, la herramienta no promete reconocer al extranjero.

5. **Ocho dígitos sin característica se asumen AMBA.** Es la regla del plan: la única característica de 2 dígitos es la 11. De 32 locales de 8 dígitos sorteados, 26 se exportan como AMBA porque el bloque existe, y 6 se abstienen porque no. No es una medida de acierto: no había una característica verdadera contra la cual comparar. Un local de Córdoba tiene 7 dígitos; uno de 6 o 7, o un 15 seguido del local y sin característica, se abstiene (32/32 en `ambiguo`).

6. **La notación científica se reconoce con signo y sin signo.** Con `E+` o `E-`, y también sin el signo (`1.234567E10`), 32/32 quedan en error, sin E.164, y el aviso `notacion-cientifica` dice que es de Excel. Sin signo solo cuenta con la coma o el punto decimal, para no confundirla con texto. `#REF!` y el resto de la basura (33 cadenas fijas) no exportan un geográfico. Un bloque no asignado, escrito como número completo, tampoco (32/32): queda en error, sin E.164, y puede traer una sugerencia. La sugerencia no se importa.

7. **Una cadena inventada a veces parece extranjera y, en esta muestra, no salió como argentina.** De 32 cadenas de largo variable, 26 se abstienen y 6 quedan como probable extranjero. Ninguna se exportó como geográfico. Eso no prueba que ninguna cadena al azar pueda caer en un bloque: si cae, el bloque existe y no es una violación. La cuenta que se sostiene en toda la corrida, muestra y banco, es la de violaciones: 0.

8. **La tabla de características viejas del banco es una copia de la del código.** La evaluación mide que el número vuelva al bloque de ENACOM de la característica nueva, no que la equivalencia vieja → nueva sea la correcta. Esa equivalencia sale de la Resolución SC 25/2011 (Boletín Oficial) y hay que contrastarla con la norma, no con esta suite. Un test solo comprueba que las dos copias de la tabla sean iguales.
