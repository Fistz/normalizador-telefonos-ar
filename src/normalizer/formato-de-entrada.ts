/** Lo que se mira del texto antes de leerlo como teléfono. */

/**
 * Una fecha completa, con año de cuatro cifras, con o sin hora: «31/12/2025», «2025-12-31». Sin
 * esto, sus 8 dígitos se leen como un número sin característica y salen como un celular.
 */
export const FECHA =
  /^(?:(?:0?[1-9]|[12]\d|3[01])([/.-])(?:0?[1-9]|[12]\d|3[01])\1(?:19|20)\d\d|(?:19|20)\d\d([/.-])(?:0?[1-9]|1[0-2])\2(?:0?[1-9]|[12]\d|3[01]))(?:[ T]\d{1,2}:\d\d(?::\d\d)?)?$/

/**
 * Lo que un programa le agrega a un número sin cambiarlo: dígitos y signos de ancho
 * completo («１１…»), y el «.0» o «,00» de una celda exportada como número decimal. Con menos de
 * 8 dígitos no se toca.
 */
export function sinFormatoDePrograma(texto: string): string {
  return texto
    .replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/^(\s*\+?\d{8,})[.,]0{1,2}\s*$/, '$1')
}
