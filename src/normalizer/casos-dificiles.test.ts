import { avisos, codigos, internos } from './avisos-para-pruebas.ts'
import { describe, expect, test } from 'vitest'
import { normalizePhone } from './normalize.ts'
import { tablaDePrueba } from './enacom-para-pruebas.ts'

const { indLookup, indbloqData: indbloq } = tablaDePrueba()

const normalize = (s: string) => normalizePhone(s, indLookup, indbloq)

describe('S1 y S2: sugerencias para revisar, sin exportar', () => {
  test.each([
    ['0 4022579', 'Crespo', '+543434022579', '343'],
    ['4598383', 'Clodomira', '+543854598383', '385'],
    ['0 3-713579', 'San Miguel de Tucumán', '+543813713579', '381'],
    ['4528383', 'Santiago del Estero', '+543854528383', '385'],
    ['366789', 'Villa Dolores', '+543544366789', '3544'],
    ['0 4528080', 'San Miguel de Tucumán', '+543814528080', '381'],
    ['4014464', 'Seguí', '+543434014464', '343'],
  ])('S1 %s en %s propone %s', (entrada, localidad, e164, area) => {
    const r = normalizePhone(entrada, indLookup, indbloq, localidad)
    expect(r.e164).toBe('')
    expect(r.error).toBe(true)
    expect(r.sugerencia).toBe(e164)
    expect(avisos(r)).toContainEqual(expect.objectContaining({ caracteristica: area }))
  })

  test('S1 no propone si no hay localidad o hay más de una opción', () => {
    expect(normalize('0 4022579').sugerencia).toBeUndefined()
    expect(normalizePhone('366789', indLookup, indbloq, 'Mendoza').sugerencia).toBeUndefined()
  })

  test('S1 también propone con la provincia sola, si tiene una única característica posible', () => {
    const r = normalizePhone(
      '4598383',
      indLookup,
      indbloq,
      undefined,
      'Santiago del Estero', // única característica de 3 dígitos en esa provincia: 385
    )
    expect(r.sugerencia).toBe('+543854598383')
  })

  test('S1 no propone por provincia si hay más de una característica posible', () => {
    // Tierra del Fuego tiene dos características de 4 dígitos (2901 y 2964): ambigüedad.
    const r = normalizePhone('491858', indLookup, indbloq, undefined, 'Tierra del Fuego')
    expect(r.sugerencia).toBeUndefined()
  })

  test('S1 lee la ciudad y la provincia de una dirección con comas', () => {
    const r = normalizePhone(
      '4598383',
      indLookup,
      indbloq,
      undefined,
      undefined,
      'Av. Siempre Viva 123, Clodomira, Santiago del Estero',
    )
    expect(r.sugerencia).toBe('+543854598383')
    expect(avisos(r)).toContainEqual(expect.objectContaining({ caracteristica: '385' }))
  })

  test('S1 cae a la provincia de la dirección si la ciudad no matchea ningún bloque', () => {
    const r = normalizePhone(
      '4598383',
      indLookup,
      indbloq,
      undefined,
      undefined,
      'Av. Siempre Viva 123, Ciudad Inventada, Santiago del Estero',
    )
    expect(r.sugerencia).toBe('+543854598383')
  })

  test('S1 sin comas en la dirección no arriesga nada', () => {
    const r = normalizePhone('4598383', indLookup, indbloq, undefined, undefined, 'Clodomira')
    expect(r.sugerencia).toBeUndefined()
  })

  test.each([
    ['011 944-1717', '+541149441717'],
    ['011 955-7979', '+541149557979'],
    ['0261 736868', '+542614736868'],
    ['0351 498686', '+543514498686'],
  ])('S2 %s propone el fijo %s y no lo exporta', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.e164).toBe('')
    expect(r.error).toBe(true)
    expect(r.sugerencia).toBe(e164)
    expect(codigos(r)).toContain('sugerencia-cuatro')
  })

  test('S2 no propone un número que cae en un bloque de celular', () => {
    for (const entrada of ['011 477-1234', '011 495-2323', '0387 531212', '0342 461234']) {
      const r = normalize(entrada)
      expect(r.sugerencia, entrada).toBeUndefined()
      expect(r.e164, entrada).toBe('')
    }
  })

  test('un número que ya trae el 4 no se completa solo', () => {
    const r = normalize('261 4-013232/284474')
    expect(r.e164).toBe('+542614013232')
    expect(r.sugerencia).toBeUndefined()
  })
})

describe('homónimos: la provincia del pueblo solo si es limítrofe', () => {
  test.each([
    ['02953 431858', 'La Pampa', 'General Campos'],
    ['0351 4047363', 'Córdoba', 'El Quebrachal'],
    ['03835 547989', 'Catamarca', 'San Fernando'],
    ['03854 458141', 'Santiago del Estero', 'General Lavalle'],
  ])('%s queda en %s', (entrada, provincia, localidad) => {
    const r = normalize(entrada)
    expect(r.provincia).toBe(provincia)
    expect(r.localidad).toBe(localidad)
    expect(r.error).toBe(false)
  })

  test('un pueblo de la provincia de al lado conserva la suya', () => {
    const r = normalize('02925 421234')
    expect(r.localidad).toBe('Bernasconi')
    expect(r.provincia).toBe('La Pampa')
  })
})

describe('el mismo número repetido en la celda', () => {
  test('no cuenta como dos números ni baja la confianza', () => {
    const solo = normalize('4606-9555')
    const repetido = normalize('4606-9555  4606-9555')
    expect(repetido.e164).toBe(solo.e164)
    expect(repetido.e164).not.toContain('|')
    expect(repetido.certeza).toBe(solo.certeza)
    expect(codigos(repetido)).toEqual(codigos(solo))
  })

  test('dos iguales y uno distinto siguen siendo dos números', () => {
    const r = normalize('0376 4031234- 4031234- 4081212')
    expect(r.e164).toBe('+543764031234 | +543764081212')
    // Que sean varios no baja la certeza: la fila va a revisión igual.
    expect(r.certeza).toBe('Alta')
  })
})

describe('característica de más delante de un número completo', () => {
  test.each([
    ['3782 3794190494', '+5493794190494'],
    ['03757 03757-15667565', '+5493757667565'],
    ['0260 0260-154700080', '+5492604700080'],
    ['0220 11-6697-1313', '+5491166971313'],
    ['06600 23-2460-0999', '+5492324600999'],
    ['3704 (03718)310303', '+543718310303'],
    ['011 23-0412-7393', '+5492304127393'],
    ['07245 22-2758-5383', '+5492227585383'],
  ])('%s usa el número escrito: %s', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.e164).toBe(e164)
    expect(r.certeza).toBe('Media')
    expect(codigos(r)).toContain('area-de-mas')
  })

  test('no inventa un número cuando sobra un dígito sin ese patrón', () => {
    for (const entrada of [
      '3704 370-4421234',
      '0236 4443-1234',
      '0220 6132-1234',
      '0341 48401234',
      '03544 4641234',
      '02266 442-1234',
      '03878 4241234',
      '3718 4421234',
    ]) {
      expect(normalize(entrada).e164, entrada).toBe('')
    }
  })
})

describe('rellenos y la letra O por cero', () => {
  test.each([
    ['000 3718-310505', '+543718310505'],
    ['0000 3715-420191', '+5493715420191'],
    ['000 03715-445454', '+543715445454'],
    ['000 3704-106666', '+5493704106666'],
    ['0000 03716-442202', '+5493716442202'],
    ['00 3865-272525', '+5493865272525'],
    ['00 4152-2868', '+541141522868'],
    ['3704140404 1', '+5493704140404'],
    ['+543758535929 1', '+5493758535929'],
    ['370- 4110858 1', '+5493704110858'],
    ['3774 522545 1', '+5493774522545'],
    ['011 29O5-9797', '+541129059797'],
    ['02241 15-7O-8123', '+5492241708123'],
  ])('%s se lee completo como %s', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.e164).toBe(e164)
    expect(r.error).toBe(false)
  })

  test('un relleno de "sin teléfono" sigue sin número', () => {
    for (const entrada of ['0 0', '381 0', '0264 9999999', 'NO POSEE NO POSEE', '03827 9999999']) {
      const r = normalize(entrada)
      expect(r.e164, entrada).toBe('')
      expect(r.error, entrada).toBe(false)
    }
  })
})

describe('internos con *, CX, Centrex o INT', () => {
  test.each([
    ['0342 4032121*2942', '+543424032121', 'Interno: 2942'],
    ['03491 571262*5091', '+543491571262', 'Interno: 5091'],
    ['03493 430131*8471', '+543493430131', 'Interno: 8471'],
    ['0342 4038585*9004', '+543424038585', 'Interno: 9004'],
    ['03404 303525 CX 3243', '+543404303525', 'Interno: 3243'],
    ['03564 395151 CX 3385', '+543564395151', 'Interno: 3385'],
    ['0381 3705858 - Centrex 9866', '+543813705858', 'Interno: 9866'],
    ['0387 4970343 -Centrex 4142', '+543874970343', 'Interno: 4142'],
    ['011 4868-4040 INT 141/142', '+541148684040', 'Interno: 141/142'],
    ['011 5380-1234 int 110 y 140', '+541153801234', 'Interno: 110 y 140'],
    ['0343 4015579 int. 1266, 1250', '+543434015579', 'Interno: 1266, 1250'],
  ])('%s → %s (%s)', (entrada, e164, nota) => {
    const r = normalize(entrada)
    expect(r.e164).toBe(e164)
    expect(r.error).toBe(false)
    expect(internos(r).map((i) => `Interno: ${i}`)).toEqual([nota])
  })

  // Un teléfono escrito después del interno no se va con el interno: antes se perdía y la
  // fila salía en Alta con un solo número.
  test.each([
    ['011 4152-4234 int 12 / 4606-4777', '+541141524234 | +541146064777', 'Interno: 12'],
    ['011 4152-4234 int 12 - 011 4606-4777', '+541141524234 | +541146064777', 'Interno: 12'],
    ['0351 4044858 int 5 y 4046579', '+543514044858 | +543514046579', 'Interno: 5'],
  ])('%s sigue teniendo los dos números', (entrada, e164, interno) => {
    const r = normalize(entrada)
    expect(r.e164).toBe(e164)
    expect(r.certeza).toBe('Alta') // varios números: va a revisión por eso, no por la certeza
    expect(internos(r).map((i) => `Interno: ${i}`)).toContain(interno)
    expect(internos(r).join(' ')).not.toMatch(/\d+\s*[/y-]\s*\d{5,}/)
  })

  test('107(int) sin número de interno no se inventa', () => {
    expect(normalize('0351 4331234-144(int)').error).toBe(true)
  })
})

describe('sufijo de 4 dígitos que empieza con 0', () => {
  test.each([
    ['011 5267-1515/0123', '+541152671515 | +541152670123'],
    ['011 4913-2525/0101', '+541149132525 | +541149130101'],
    ['011 4527-3579/0202', '+541145273579 | +541145270202'],
    ['011 4337-5959/0303', '+541143375959 | +541143370303'],
    ['2906-5579 / 0505', '+541129065579 | +541129060505'],
    ['011 4336-0404/0606', '+541143360404 | +541143360606'],
    ['011 5204-8888/0707', '+541152048888 | +541152040707'],
  ])('%s completa el segundo número: %s', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.e164).toBe(e164)
    expect(r.error).toBe(false)
  })

  test('un 0XXX que coincide con una característica también es sufijo', () => {
    // Una característica sola no es un teléfono: "/0221" son los últimos 4 dígitos.
    const r = normalize('011 5267-1515/0221')
    expect(r.e164).toBe('+541152671515 | +541152670221')
    expect(r.certeza).toBe('Alta')
  })

  test('una característica con número atrás sigue siendo otro número', () => {
    const r = normalize('011 5267-1515 / 0221 401-1234')
    expect(r.e164).toBe('+541152671515 | +542214011234')
  })
})

describe('números que no figuran en ENACOM', () => {
  test('0381 3836461234 no se exporta: va a revisión con el número armado como sugerencia', () => {
    const r = normalize('0381 3836461234')
    expect(r.error).toBe(true)
    expect(r.e164).toBe('')
    expect(r.sugerencia).toBe('+543836461234')
    expect(codigos(r)).toContain('no-figura')
  })

  test.each(['3439123456', '2646441234', '2982999999'])(
    '%s no cae en ningún bloque: no se adivina el tipo',
    (entrada) => {
      const r = normalize(entrada)
      expect(r.error).toBe(true)
      expect(r.tipo).toBe('')
      expect(r.sugerencia).toMatch(/^\+54/)
    },
  )

  test('un número asignado se sigue leyendo igual', () => {
    expect(normalize('3436016464').e164).toBe('+5493436016464')
    expect(normalize('2646411234').localidad).toBe('San Agustín del Valle Fertil')
  })
})

describe('tres o más números unidos con guiones', () => {
  test.each([
    ['0351 4044858-4046579-4046171', '+543514044858 | +543514046579 | +543514046171'],
    [
      '0376 4029090- 154006343- 154015353- 154072222',
      '+543764029090 | +5493764006343 | +5493764015353 | +5493764072222',
    ],
    // 3743 661234 no figura en ENACOM: queda afuera y la fila va a revisión.
    ['3743 15678989- 15661234- 3743 15588373', '+5493743678989 | +543743588373'],
    ['03743 309898- 3764053737- 3743578161', '+543743309898 | +5493764053737 | +5493743578161'],
    [
      '03757 257252- 243121- 257151- 257345- 257222',
      '+543757257252 | +5493757243121 | +543757257151 | +543757257345 | +543757257222',
    ],
    ['0376 4046767- 154061686- 4040707', '+543764046767 | +5493764061686 | +543764040707'],
  ])('%s se parte en %s', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.e164).toBe(e164)
    expect(r.error).toBe(false)
    expect(codigos(r)).toContain('varios')
  })

  test('un número con guion de formato sigue siendo uno solo', () => {
    const r = normalize('0351 449-3579')
    expect(r.e164).toBe('+543514493579')
    expect(r.e164).not.toContain('|')
  })

  test('no parte si una parte no tiene el largo exacto', () => {
    expect(normalize('0351 4331234-144(int)').error).toBe(true)
    expect(normalize('0236 4443-1234').e164).toBe('')
  })
})

describe('ENACOM fijo le gana al 15 escrito', () => {
  test.each([
    ['02929 15-42-0303', '+542929420303'],
    ['0342 156003333', '+543426003333'],
    ['03754 15557171', '+543754557171'],
    ['0294 154000919', '+542944000919'],
  ])('%s se exporta como fijo %s, sin WhatsApp', (entrada, e164) => {
    const r = normalize(entrada)
    expect(r.e164).toBe(e164)
    expect(r.tipo).toBe('fijo')
    expect(r.certeza).toBe('Media')
    expect(r.error).toBe(false)
    expect(codigos(r)).toContain('quince-en-fijo')
  })
})

describe('guiones sueltos de relleno al final no tapan el número', () => {
  test('011 6632-8686 INTERNO 3207---------- se lee con el interno', () => {
    const r = normalize('011 6632-8686 INTERNO 3207----------')
    expect(r.e164).toBe('+541166328686')
    expect(r.error).toBe(false)
    expect(internos(r)).toEqual(['3207'])
  })

  test('un guión o una barra reales no se tocan', () => {
    expect(normalize('4606-7272').e164).toBe('+541146067272')
    expect(normalize('4343579 / int 2026').error).toBe(true)
  })
})

describe('salto de línea y nota del 0', () => {
  test('un salto de línea separa números, aunque un renglón traiga dos', () => {
    const r = normalize('0343-5569696 0342 404 6262\n0343 401 3313')
    expect(r.e164).toBe('+5493435569696 | +5493424046262 | +5493434013313')
    expect(r.indicativo).toBe('343 | 342 | 343')
    expect(r.avisos[0]).toEqual({ codigo: 'varios', cantidad: 3 })
    expect(r.partes?.flatMap((p) => p.avisos.map((a) => a.codigo))).not.toContain('varios')
  })

  test('un número partido en dos renglones sigue siendo uno solo', () => {
    expect(normalize('0343\n4013313').e164).toBe('+5493434013313')
  })

  test('un renglón vacío adelante no cambia nada', () => {
    expect(normalize('\n03447 44 0678').e164).toBe('+543447440678')
  })

  test('el número que hereda la característica no dice "Con 0 inicial"', () => {
    const r = normalize('343 4022202 / 4022656 / 4022636')
    expect(r.e164).toBe('+543434022202 | +543434022656 | +543434022636')
    expect(codigos(r)).not.toContain('cero-inicial')
  })

  test('si el 0 sí venía escrito en el primero, la nota sigue', () => {
    expect(normalize('0343 4022202 / 4022656').partes?.[0].avisos).toContainEqual({
      codigo: 'cero-inicial',
    })
  })
})
