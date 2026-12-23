import { describe, expect, it } from 'vitest'
import type { TripBooking } from '@/types/database'
import { plazo, resumen } from './resumen'

const b = (x: Partial<TripBooking>): TripBooking => ({
  id: 'x', trip_id: 't', activity_id: null, kind: 'other', title: 'x', details: null, provider: null, link: null,
  date_start: null, date_end: null, price: null, currency: 'EUR', price_seen_on: null, book_by: null,
  order_index: 0, booked_at: null, created_at: '2026-01-01', ...x,
})

describe('resumen', () => {
  it('ordena lo pendiente y no mezcla monedas', () => {
    const r = resumen([
      b({ id: 'b', order_index: 2, price: 100 }), b({ id: 'a', order_index: 1, price: 50.5 }),
      b({ id: 'c', order_index: 3, price: 8000, currency: 'JPY' }), b({ id: 'd', price: 40, booked_at: '2026-01-02' }),
    ])
    expect(r.porHacer.map(x => x.id)).toEqual(['a', 'b', 'c'])
    expect(r.falta).toEqual([['EUR', 150.5], ['JPY', 8000]])
    expect(r.reservado).toEqual([['EUR', 40]])
  })
  it('avisa con la fecha del precio más antiguo de lo pendiente', () => {
    expect(resumen([
      b({ price: 1, price_seen_on: '2026-03-05' }), b({ price: 1, price_seen_on: '2026-03-02' }),
      b({ price: 1, price_seen_on: '2026-01-01', booked_at: '2026-01-02' }),
    ]).preciosDel).toBe('2026-03-02')
  })
})

describe('plazo', () => {
  it('distingue sin fecha, con tiempo, pronto y pasado', () => {
    expect(plazo(null, '2026-03-01')).toBe('sin')
    expect(plazo('2026-03-20', '2026-03-01')).toBe('bien')
    expect(plazo('2026-03-08', '2026-03-01')).toBe('pronto')
    expect(plazo('2026-03-01', '2026-03-01')).toBe('pronto')
    expect(plazo('2026-02-28', '2026-03-01')).toBe('pasado')
  })
})
