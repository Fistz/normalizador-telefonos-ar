# Cambios

Formato: [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versiones: [SemVer](https://semver.org/lang/es/).

## [2.0.0]

### Cambia (rompe compatibilidad)

- `tipo` devuelve un código en vez de una frase: `fijo`, `celular`, `0800`, `0810`, `0600`, `0610`, `extranjero`, `probable-extranjero`, `sin-telefono`, o vacío si hay error. Antes devolvía `Fijo`, `Celular`, `Extranjero - Ver notas`, `Probable extranjero sin + — verificar` y `Sin teléfono`.
- El paquete se instala compilado: `main` y `exports` apuntan a `dist/index.js`, con sus tipos. Se puede importar desde Node sin bundler.
- `NormalizeResult` ya no tiene el campo `revisado`, que la librería nunca completaba.

### Agrega

- [docs/api.md](docs/api.md): funciones, campos del resultado, tipos, certezas y todos los avisos.
- Se exportan los tipos `Tipo`, `Certeza`, `Aviso` y `CodigoAviso`, y la función `esAvisoDeError`.
- Cada copia nueva de ENACOM sale como versión nueva: la tarea mensual sube la versión en su PR, y al mergearlo se crean el tag y la release.

### Corrige

- `644-3579 0351` (el número partido con un guion, un punto o un espacio y la característica atrás) salía como un número de Australia. Ahora se lee como `invertidos`.
- `3549 9696` (una característica y cuatro dígitos con dos alternados) salía como un celular de AMBA con certeza Alta. Ahora es una celda sin teléfono, como decía el comentario.
- Los teléfonos del repo (pruebas, comentarios y documentos) ya no pueden ser de nadie. Antes eran un bloque real de ENACOM con un final de relleno, y algunos resultaron ser de empresas o personas. Ahora los completos caen en bloques que ENACOM no asignó, que las pruebas leen con `tablaDePrueba()`, y los de bloques reales se escriben con `xxxx`. La prueba `numeros-de-prueba.test.ts` rechaza cualquier número completo en un bloque asignado. Los 0800, 0810, 0600 y 0610 no están en la tabla de ENACOM: se reemplazaron por otros buscados en la web.
- `ejemplos/uso-basico.mjs` recibe los teléfonos como argumentos, en vez de traerlos escritos.
- La tarea mensual de ENACOM lanza el CI sobre la rama de su PR: sin eso, `main` no lo dejaba entrar.

## [1.0.0]

Primera versión pública.

- Normalización a E.164, con localidad, provincia, tipo de línea y certeza, según la copia de ENACOM del 2026-11-05.
- Corrección de errores de carga comunes: característica repetida o escrita después del número, dígito o 0 de más, 15 escrito en un fijo, característica vieja (Res. 25/2011), varios números en una celda, rellenos, notación científica.
- Suite de evaluación reproducible (`npm run eval`) y comparación contra otra versión (`npm run comparar`).
- Actualización mensual de los datos de ENACOM con GitHub Actions.
