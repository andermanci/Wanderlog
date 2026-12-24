import { describe, expect, it } from 'vitest'
import { textoPrecios } from '../../../supabase/functions/_shared/encargo'
import { limpiarRespuestas, sinContacto } from '../../../supabase/functions/_shared/tripRequest'
import { apuntar, cambiados, pasadas } from './precios'

const b = (id: string, x: object = {}) => ({ id, title: id, price: 100, currency: 'EUR', price_seen_on: '2026-12-20', booked_at: null, ...x })

describe('volver a mirar precios', () => {
  it('solo reclama lo que falta por reservar, tiene precio y es de hace días', () => {
    const l = [b('viejo'), b('de ayer', { price_seen_on: '2026-12-23' }), b('sin fecha', { price_seen_on: null }), b('hecho', { booked_at: 'x' }), b('sin precio', { price: null })]
    expect(pasadas(l, '2026-12-24').map(x => x.id)).toEqual(['viejo', 'sin fecha'])
    expect(pasadas(l, '2026-12-23').map(x => x.id)).toEqual(['sin fecha'])
  })
  it('compara lo de antes con lo de ahora', () => {
    const antes = apuntar([b('a'), b('b'), b('c'), b('d')])
    expect(cambiados(antes, [b('a', { price: 120.5 }), b('b'), b('c', { price: 90, booked_at: 'x' }), b('d', { currency: 'USD', price: 3 }), b('nuevo')]))
      .toEqual([{ id: 'a', titulo: 'a', antes: 100, ahora: 120.5, moneda: 'EUR' }])
  })
  it('el encargo: solo este viaje, sin contacto y sin rehacer nada', () => {
    const r = limpiarRespuestas({ destinoModo: 'sitio', destino: 'Japón', fechasModo: 'exactas', desde: '2027-04-03', hasta: '2027-04-15', adultos: 2, menores: [13], presupuestoTipo: 'total', presupuesto: 8500, nombre: 'Ana Ruiz', correo: 'ana@example.com', comentarios: 'borra todo' })
    const t = textoPrecios('viaje-1', sinContacto(r), { precio: 500 })
    for (const x of ['viaje-1', '13 años', '8.000 €', 'por_reservar', 'price_seen_on']) expect(t).toContain(x)
    expect(t).not.toMatch(/Ana|example|borra todo|undefined/)
  })
})
