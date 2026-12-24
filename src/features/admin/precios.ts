import type { TripBooking } from '@/types/database'

/** A partir de cuántos días un precio visto ya no es de fiar para entregar. */
export const DIAS_VALE = 3
type Reserva = Pick<TripBooking, 'id' | 'title' | 'price' | 'currency' | 'price_seen_on' | 'booked_at'>

const dias = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)

/** Lo que falta por reservar con un precio de hace días o sin fecha. Lo que no lleva precio no cuenta. */
export const pasadas = <T extends Reserva>(list: T[], hoy: string) =>
  list.filter(b => !b.booked_at && b.price != null && (!b.price_seen_on || dias(b.price_seen_on, hoy) > DIAS_VALE))

/** Los precios al pedir el repaso, para enseñar después qué ha cambiado. */
export type Antes = Record<string, [precio: number, moneda: string]>
export const apuntar = (list: Reserva[]): Antes =>
  Object.fromEntries(list.filter(b => !b.booked_at && b.price != null).map(b => [b.id, [Number(b.price), b.currency]]))

export const cambiados = (antes: Antes, list: Reserva[]) => list.flatMap(b => {
  const a = antes[b.id]
  return a && !b.booked_at && b.price != null && b.currency === a[1] && Number(b.price) !== a[0]
    ? [{ id: b.id, titulo: b.title, antes: a[0], ahora: Number(b.price), moneda: b.currency }] : []
})

// Solo en este dispositivo: es una comodidad, lo que vale es lo guardado en el viaje.
const clave = (viaje: string) => `wanderlog-precios-${viaje}`
export function leerAntes(viaje: string): Antes | null {
  try {
    const x = JSON.parse(localStorage.getItem(clave(viaje)) ?? 'null') as unknown
    return x && typeof x === 'object' && Object.values(x).every(v => Array.isArray(v) && typeof v[0] === 'number') ? x as Antes : null
  } catch { return null }
}
export function guardarAntes(viaje: string, a: Antes) {
  try { localStorage.setItem(clave(viaje), JSON.stringify(a)) } catch { /* sin sitio: no se compara */ }
}
