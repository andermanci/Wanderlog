import { describe, expect, it } from 'vitest'
import { limpiarPropuesta, partir } from '../../../../supabase/functions/_shared/propuesta'
import { avisoSencillo } from './avisoSencillo'

describe('lo que conviene saber', () => {
  it('parte un párrafo sin perder nada ni cortar cifras u horas', () => {
    expect(partir('La cueva de Cabagnow cierra lunes y viernes: la tenéis en sábado.')).toEqual({ titulo: 'La cueva de Cabagnow cierra lunes y viernes', detalle: 'La tenéis en sábado.' })
    expect(partir('El total de 3.870 € incluye la reserva y se sale a las 10:00.').detalle).toBe('')
  })
  it('acepta las claves antiguas y las nuevas', () => {
    const { claves } = limpiarPropuesta({ claves: ['Con pasaporte español no hace falta visado hasta 30 días: basta el pasaporte.', { titulo: 'El volcán está en alerta', detalle: 'Puede afectar a los vuelos.', tipo: 'ojo' }, { titulo: 'Sin tipo' }, { detalle: 'sin título' }] })
    expect(claves.map(c => c.tipo)).toEqual(['antes', 'ojo', 'plan'])
    expect(limpiarPropuesta({ claves }).claves).toEqual(claves)
  })
  it('dice un rodeo en una frase', () => {
    const x = avisoSencillo({ nivel: 'grave', fecha: '2027-02-27', texto: 'Si se elige «Mañana libre»: Se da un rodeo: 7.3 km, y en este orden serían 5.8: Playa → Cueva → Masaje.' })
    expect(x.titulo).toMatch(/27: se da un rodeo de 1,5 km, solo si se elige «Mañana libre»$/)
    expect(x.detalle).toBe('Sería más corto en este orden: Playa → Cueva → Masaje.')
  })
})
