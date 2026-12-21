# Cambios

Formato: [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versiones: [SemVer](https://semver.org/lang/es/).

## [2.1.2] - 2026-12-21

### Agrega

- Aviso `otra-lectura`: cuando los mismos dígitos admiten otro número argentino, lo muestra para confirmarlo. Pasa con una característica vieja pegada al número (la certeza baja a Media) y con un 0 de más que hace parecer extranjero al número (`00…`). El número devuelto no cambia.

## [2.1.1] - 2026-12-18

### Corrige

- El aviso `numero-de-servicio` salía para cualquier número de 3 dígitos que empezara con 1, como `123`. Ahora sale solo para los servicios que existen: los de la tabla de códigos de servicios especiales de ENACOM (100, 101, 107, 144 y los demás) y el 911. Los otros vuelven a ser `muy-corto`, como antes de la 2.1.0.

## [2.1.0] - 2026-12-17

### Agrega

- Aviso `numero-de-servicio`: 911, 112, 107 y los demás números de servicio de 3 dígitos. Antes salían como `muy-corto`, que da a entender que les faltan dígitos.
- Aviso `posible-redondeo`: 12 o 13 dígitos solos que terminan en cinco ceros o más, como los que deja Excel al redondear un número que mostraba en notación científica. Antes salían con certeza Alta y sin aviso; ahora salen con certeza Media como mucho.

### Corrige

- `1234567890` y `abc123def4567890` salían como un número de EE.UU. o Canadá sin +. Ahora un número que empieza con 1 solo se toma como de allá si tiene su forma: 10 dígitos después del 1, y el primero y el cuarto de 2 a 9.
- `11 5000 221` (un número del 11 al que le falta un dígito) sugería que podía ser de EE.UU. o Canadá (+1). Ya no lo sugiere: con la misma regla, no tiene la forma de un número de allá.
- `1 212 555 0199` daba error y `1-212-555-0199` salía como probable extranjero. El 1 separado por un espacio se tomaba como un relleno. Ahora los dos salen igual.
- Un 0800, 0810, 0600 o 0610 con 6 dígitos después del prefijo salía sin error, para revisar. Ahora es `nacional-incompleto`, como los que tienen menos.
- El CI corre con permiso de solo lectura sobre el repo.

## [2.0.0] - 2026-12-17

### Cambia (rompe compatibilidad)

- `tipo` devuelve un código en vez de una frase: `fijo`, `celular`, `0800`, `0810`, `0600`, `0610`, `extranjero`, `probable-extranjero`, `sin-telefono`, o vacío si hay error. Antes devolvía `Fijo`, `Celular`, `Extranjero - Ver notas`, `Probable extranjero sin + — verificar` y `Sin teléfono`.
- El paquete se instala compilado: `main` y `exports` apuntan a `dist/index.js`, con sus tipos. Se puede importar desde Node sin bundler.
- `NormalizeResult` ya no tiene el campo `revisado`, que la librería nunca completaba.

### Agrega

- [docs/manual-de-uso.md](docs/manual-de-uso.md): funciones, campos del resultado, tipos, certezas y todos los avisos.
- Se exportan los tipos `Tipo`, `Certeza`, `Aviso` y `CodigoAviso`, y la función `esAvisoDeError`.
- Cada copia nueva de ENACOM sale como versión nueva: la tarea mensual sube la versión en su PR, y al mergearlo se crean el tag y la release.

### Corrige

- `644-3579 0351` (el número partido con un guion, un punto o un espacio y la característica atrás) salía como un número de Australia. Ahora se lee como `invertidos`.
- `3549 9696` (una característica y cuatro dígitos con dos alternados) salía como un celular de AMBA con certeza Alta. Ahora es una celda sin teléfono, como decía el comentario.
- Los teléfonos del repo (pruebas, comentarios y documentos) ya no pueden ser de nadie. Antes eran un bloque real de ENACOM con un final de relleno, y algunos resultaron ser de empresas o personas. Ahora los completos caen en bloques que ENACOM no asignó, que las pruebas leen con `tablaDePrueba()`, y los de bloques reales se escriben con `xxxx`. La prueba `numeros-de-prueba.test.ts` rechaza cualquier número completo en un bloque asignado. Los 0800, 0810, 0600 y 0610 no están en la tabla de ENACOM: se reemplazaron por otros buscados en la web.
- `ejemplos/uso-basico.mjs` recibe los teléfonos como argumentos, en vez de traerlos escritos.
- La tarea mensual de ENACOM lanza el CI sobre la rama de su PR: sin eso, `main` no lo dejaba entrar.

## [1.0.0] - 2026-12-16

Primera versión pública.

- Normalización a E.164, con localidad, provincia, tipo de línea y certeza, según la copia de ENACOM del 2026-11-05.
- Corrección de errores de carga comunes: característica repetida o escrita después del número, dígito o 0 de más, 15 escrito en un fijo, característica vieja (Res. 25/2011), varios números en una celda, rellenos, notación científica.
- Suite de evaluación reproducible (`npm run eval`) y comparación contra otra versión (`npm run comparar`).
- Actualización mensual de los datos de ENACOM con GitHub Actions.

[2.1.2]: https://github.com/Fistz/normalizador-telefonos-ar/releases/tag/v2.1.2
[2.1.1]: https://github.com/Fistz/normalizador-telefonos-ar/releases/tag/v2.1.1
[2.1.0]: https://github.com/Fistz/normalizador-telefonos-ar/releases/tag/v2.1.0
[2.0.0]: https://github.com/Fistz/normalizador-telefonos-ar/releases/tag/v2.0.0
