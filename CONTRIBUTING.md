# Cómo aportar

Los aportes son bienvenidos. Ningún cambio entra a `main` sin la aprobación de quien mantiene el repo.

## Antes de escribir código

Abrí un Issue (un pedido o un reporte en la pestaña _Issues_) que cuente qué entrada falla, qué salió y qué esperabas.

**Nunca pegues un teléfono real**, ni propio ni de otra persona o empresa. Conservá los primeros dígitos (la característica y el bloque) y cambiá los últimos 4 por `xxxx`: `0351 422-xxxx`, `011 4729-xxxx`. El problema casi siempre está en la forma de escribirlo, no en el número.

## Para preparar un cambio

Hace falta Node 22 o superior.

```bash
npm ci
npm run test:run
npm run lint
npm run format:check
npm run typecheck
npm run knip
```

1. Hacé una copia del repo (_fork_) y una rama para tu cambio.
2. Agregá una prueba que falle sin tu cambio y pase con él.
3. Corré los chequeos de arriba. El CI corre los mismos y además revisa el contenido del paquete y busca claves en la historia (gitleaks).
4. Abrí un _pull request_ (el pedido para que tu cambio entre) y explicá qué entrada cambia de resultado.

## Reglas del código

- Un número completo de las pruebas, comentarios y documentos tiene que caer en un bloque que ENACOM no asignó: así no puede ser de nadie. Para que el normalizador lo lea, el bloque se agrega a `BLOQUES_DE_PRUEBA` (en `src/normalizer/enacom-para-pruebas.ts`) con la localidad y el tipo de un bloque real de la misma característica, y la prueba usa `tablaDePrueba()`. `numeros-de-prueba.test.ts` rechaza cualquier número completo en un bloque asignado, aunque termine en `0000` o `1234`.
- Para hablar de un bloque real, escribí el bloque y no un número: `0351 422-xxxx`, o la clave `351422`.
- Los 0800, 0810, 0600 y 0610 no están en la tabla de ENACOM, así que no hay forma de saber si están libres. Antes de agregar uno, buscalo en la web.
- Un comentario explica por qué el código hace algo que no es obvio.
- Una regla nueva corrige solo cuando el resultado cae en un bloque real. Si hay duda, no se exporta.
- Si el cambio altera resultados a propósito, `npm run comparar` muestra cuáles.
- Los archivos de `datos/` no se editan a mano (ver [docs/datos.md](docs/datos.md)).

Al aportar aceptás que tu código se publique bajo la [licencia MIT](LICENSE) del repo.
