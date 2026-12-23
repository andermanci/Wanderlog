import type { TripBooking } from '@/types/database'

const orden = (a: TripBooking, b: TripBooking) => a.order_index - b.order_index || a.created_at.localeCompare(b.created_at)

/** Suma por moneda: euros y yenes no se pueden sumar a pelo. */
function sumar(list: TripBooking[]): [string, number][] {
  const m = new Map<string, number>()
  for (const b of list) if (b.price) m.set(b.currency, (m.get(b.currency) ?? 0) + Number(b.price))
  return [...m]
}

/** Lo que falta (en orden), lo hecho y las cuentas. */
export function resumen(list: TripBooking[]) {
  const porHacer = list.filter(b => !b.booked_at).sort(orden)
  const hechas = list.filter(b => b.booked_at).sort(orden)
  const vistos = porHacer.filter(b => b.price != null && b.price_seen_on).map(b => b.price_seen_on!).sort()
  return { porHacer, hechas, falta: sumar(porHacer), reservado: sumar(hechas), preciosDel: vistos[0] ?? null }
}

/** Cómo va de tiempo una reserva: `hoy` y la fecha límite en YYYY-MM-DD. */
export function plazo(bookBy: string | null, hoy: string): 'sin' | 'bien' | 'pronto' | 'pasado' {
  if (!bookBy) return 'sin'
  const dias = Math.round((Date.parse(bookBy) - Date.parse(hoy)) / 86_400_000)
  return dias < 0 ? 'pasado' : dias <= 7 ? 'pronto' : 'bien'
}
