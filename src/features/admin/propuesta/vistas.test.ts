import { describe, expect, it } from 'vitest'
import { aplicar, limpiarMarcas, limpiarPropuesta, SIN_MARCAS } from '../../../../supabase/functions/_shared/propuesta'
import { ciudadesDe } from './ciudades'
import { idPin, vistaDe, vistasDe } from './vistas'

const o = (titulo: string, lat: number | null = null, mas = {}) => ({ titulo, lat, lng: lat, ...mas })
const p = limpiarPropuesta({
  rutas: [{ nombre: 'A', noches: [{ lugar: 'Uno', noches: 2 }, { lugar: 'Lejos', noches: 1 }] }, { nombre: 'B', noches: [{ lugar: 'Uno', noches: 3 }] }],
  bases: [{ lugar: 'Uno, centro', desde: '2027-05-05', hasta: '2027-05-07', opciones: [o('H1', 10, { precio: 1200 }), o('H2', 11), o('H3')] }],
  dias: [{ fecha: '2027-05-05', bloques: [
    { tipo: 'vuelo', opciones: [o('Vuelo', 80)] }, { tipo: 'visita', hora: '10:00', opciones: [o('Museo', 10.1), o('Parque', 10.2)] },
    { tipo: 'comida', opciones: [o('Bar')] }, { tipo: 'libre', opciones: [o('Siesta')] },
  ] }],
})
const ver = (m = SIN_MARCAS) => vistasDe(p, m, aplicar(p, m), ciudadesDe(p))

describe('el mapa de la propuesta', () => {
  it('sitúa solo lo que tiene coordenadas y dice lo que falta', () => {
    const [viaje, dormir, dia] = ver()
    expect(viaje.sin).toEqual(['Lejos'])
    expect(viaje.pines.map(x => x.titulo)).toEqual(['Uno', 'Museo'])
    expect(dormir.pines.map(x => [x.titulo, x.va])).toEqual([['H1', true], ['H2', false]])
    expect(dormir.sin).toEqual(['H3'])
    expect(dia.pines.map(x => [x.titulo, x.rotulo, x.va])).toEqual([['Museo', '1', true], ['Parque', '', false], ['H1', '', true]])
    expect(dia.sin).toEqual(['Bar'])
  })
  it('sigue lo que se elige', () => {
    const b = p.dias[0].bloques[1], m = limpiarMarcas({ elige: { [b.id]: 'o2', [p.bases[0].id]: 'o2' } }), vs = ver(m), dia = vs[2]
    expect(dia.pines.filter(x => x.va).map(x => x.titulo)).toEqual(['Parque', 'H2'])
    expect(vistaDe(vs, idPin(b, b.opciones[0]))?.id).toBe('2027-05-05')
  })
  it('con otra ruta no enseña los días de esta', () => {
    expect(ver(limpiarMarcas({ ruta: p.rutas[1].id }))[0].pines.map(x => x.titulo)).toEqual(['Uno'])
  })
})
