import { describe, test, expect } from 'vitest'
import { copiaDelRepo } from './enacom-para-pruebas.ts'

// Bloques que trae la copia de ENACOM de datos/: si alguien vuelve a una copia vieja, estos
// tests fallan. Usan la copia real, así que miran el bloque y no escriben un número completo.
const { indbloqData: indbloq } = copiaDelRepo()

describe('bloques nuevos de la copia de ENACOM', () => {
  test('un celular de un operador móvil virtual en Misiones es un bloque de celulares', () => {
    expect(indbloq['3754607']).toEqual({
      localidad: 'Leandro N. Alem',
      tipo: 'CEL',
      indicativo: '3754',
    })
  })

  test('un fijo nuevo de Santa Teresita es un bloque de fijos con su localidad', () => {
    expect(indbloq['2246520']).toEqual({
      localidad: 'Santa Teresita',
      tipo: 'FIJO',
      indicativo: '2246',
    })
  })
})
