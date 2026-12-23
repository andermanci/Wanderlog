import { describe, expect, it } from 'vitest'
import { juntar, limpiarPropuesta, type Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import { novedades, resumirPrevia } from '../../../../supabase/functions/_shared/novedades'

const o = (titulo: string, place_id?: string) => ({ titulo, place_id })
const b = (hora: string, ...opciones: unknown[]) => ({ tipo: 'visita', hora, opciones })
const v1 = limpiarPropuesta({
  titulo: 'V', rutas: [{ nombre: 'A', noches: [{ lugar: 'Uno', noches: 2 }] }],
  bases: [{ lugar: 'Uno, centro', desde: '2027-05-05', hasta: '2027-05-07', opciones: [o('H1'), o('H2')] }],
  dias: [{ fecha: '2027-05-05', bloques: [b('10:00', o('Museo')), b('13:00', o('Bar'))] }, { fecha: '2027-05-06', bloques: [b('10:00', o('Playa'))] }],
  dinero: [{ concepto: 'Todo', importe: 1000, real: true }],
})
const v2 = (x: object): Propuesta => limpiarPropuesta({ ...juntar(v1, x), previa: resumirPrevia(v1, 1) })
const textos = (p: Propuesta) => novedades(p).lista.map(x => `${x.titulo}: ${x.texto}`)

describe('qué ha cambiado', () => {
  it('sin versión anterior, o si es igual, nada', () => {
    expect(novedades(v1).lista).toEqual([])
    expect(novedades(v2({}))).toMatchObject({ lista: [], total: null })
  })
  it('ponerle la ficha o cambiar mayúsculas no es un cambio', () => {
    expect(textos(v2({ dias: [{ fecha: '2027-05-05', bloques: [b('10:00', o('museo', 'x')), b('13:00', o('Bar', 'y'))] }] }))).toEqual([])
  })
  it('hotel, precio, lo que entra y sale, y las horas', () => {
    const p = v2({
      bases: [{ lugar: 'Uno', desde: '2027-05-05', hasta: '2027-05-07', opciones: [o('H2'), o('H1'), o('H3')] }], dinero: [{ concepto: 'Todo', importe: 900, real: true }],
      dias: [{ fecha: '2027-05-05', bloques: [b('10:00', o('Parque'), o('Zoo')), b('13:00', o('Bar'))] }, { fecha: '2027-05-06', bloques: [b('11:00', o('Playa'))] }],
    })
    expect(textos(p)).toEqual([
      'Dormir en Uno: Ahora recomienda «H2», antes «H1». Opción nueva: «H3».',
      'miércoles 5 de mayo: Entra «Parque». Sale «Museo». Para elegir: «Zoo».', 'jueves 6 de mayo: Cambia el orden o las horas.',
    ])
    expect(novedades(p).total).toEqual({ antes: 1000, ahora: 900 })
    expect([...novedades(p).nuevas]).toEqual(['b1|o3', '2027-05-05/1|o1', '2027-05-05/1|o2'])
  })
  it('con otra ruta no se compara día a día', () => {
    const l = novedades(v2({ rutas: [{ nombre: 'B', noches: [{ lugar: 'Dos', noches: 2 }] }] })).lista
    expect(l.map(x => x.paso)).toEqual(['ruta', 'dias'])
  })
})
