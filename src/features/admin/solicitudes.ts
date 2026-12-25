import { addDays, format, parseISO } from 'date-fns'
import type { Tone } from '@/design'
import { destinoPorNombre } from '@/features/request/destinos'
import type { AdminRequestRow, Hito, RequestStatus } from '@/types/database'
import { cuentas, nochesEntre, nombreMes, type Contestado } from '../../../supabase/functions/_shared/tripRequest'
import { tramo } from './propuesta/formato'
import type { Sitio } from './propuesta/fotos'

export const ESTADOS: Record<RequestStatus, { label: string; plural: string; tone: Tone; toca: string }> = {
  nueva: { label: 'Nueva', plural: 'Nuevas', tone: 'primary', toca: 'Léela y decide' },
  aceptada: { label: 'Aceptada', plural: 'Aceptadas', tone: 'info', toca: 'Prepárala con Claude' },
  en_revision: { label: 'En revisión', plural: 'En revisión', tone: 'warning', toca: 'Revisa el viaje y entrégalo' },
  entregada: { label: 'Entregada', plural: 'Entregadas', tone: 'success', toca: 'Ya la tiene el cliente' },
  descartada: { label: 'Descartada', plural: 'Descartadas', tone: 'neutral', toca: 'Se puede recuperar' },
}

/** La foto del destino. Solo si es uno de nuestra lista: lo que escriben a mano («algo de playa») daría cualquier cosa. */
export function fotoDestino(r: Contestado): Sitio {
  const d = r.destinoModo === 'sorpresa' ? null : destinoPorNombre(r.destino)
  return d ? { busca: d.pais && d.pais !== d.nombre ? `${d.nombre}, ${d.pais}` : d.nombre } : {}
}

export const fechasCortas = (r: Contestado) => r.fechasModo === 'exactas' ? tramo(r.desde, r.hasta) : nombreMes(r.mes)
export const nochesDe = (r: Contestado) => r.fechasModo === 'exactas' ? nochesEntre(r.desde, r.hasta) : r.noches

/** El precio escrito a mano: entero y con un tope, o null. 0 = esta vez no se cobra. */
export const precioValido = (x: string) => /^\d{1,5}$/.test(x) && Number(x) <= 20000 ? Number(x) : null

type Trato = Pick<AdminRequestRow, 'status' | 'answers' | 'trip_id' | 'tarifa' | 'precio' | 'acepto_at' | 'pago1_at' | 'pago2_at'>
/** Cómo va el cobro: las dos mitades, qué se apunta ahora y qué falta que haga el cliente, si falta algo. */
export function cobro(s: Trato): { precio: number; mitades: [number, number]; toca: Hito | null; falta: Hito | null } {
  const { precio } = cuentas(s.answers, s), primera = Math.ceil(precio / 2)
  const toca = !s.acepto_at ? 'acepto' : !precio ? null : !s.pago1_at ? 'pago1' : !s.pago2_at ? 'pago2' : null
  // Si ya hay viaje y no se apuntó el sí, es que no se lleva la cuenta aquí. La segunda mitad se pide con el viaje listo, antes de entregarlo.
  const falta = s.status === 'nueva' || s.status === 'descartada' || (toca === 'acepto' && (s.status !== 'aceptada' || s.trip_id)) || (toca === 'pago2' && s.status !== 'entregada' && !s.trip_id) ? null : toca
  return { precio, mitades: [primera, precio - primera], toca, falta }
}
export const FALTA: Record<Hito, string> = { acepto: 'Espera a que te diga que sí', pago1: 'Falta la primera mitad', pago2: 'Falta la segunda mitad' }

/**
 * El día en que se puede empezar, si el cliente no pidió hacerlo ya y aún está a tiempo de echarse atrás. null = no hay que esperar.
 * Los 14 días naturales se cuentan desde el siguiente al del sí, así que se empieza cuando el último ha terminado.
 */
export function esperaHasta(s: Trato & Pick<AdminRequestRow, 'pidio_ya'>, hoy: string): string | null {
  if (!s.acepto_at || s.pidio_ya || s.status !== 'aceptada' || s.trip_id || !cobro(s).precio) return null
  const dia = format(addDays(parseISO(s.acepto_at), 15), 'yyyy-MM-dd')
  return dia > hoy ? dia : null
}

/** El último día del viaje: el del viaje enlazado o, si no hay, el que pidió. null = no se sabe. */
export const finDe = (s: Pick<AdminRequestRow, 'answers' | 'trip_id'>, viajes: { id: string; end_date: string | null }[] | undefined) =>
  viajes?.find(v => v.id === s.trip_id)?.end_date?.slice(0, 10) ?? (s.answers.fechasModo === 'exactas' ? s.answers.hasta : null)
/** Cuántos días lleva el listado recordando que se pida la opinión: no sabe si ya se ha pedido. */
export const DIAS_OPINION = 30
export const reciente = (fin: string | null, hoy: string) => !!fin && fin < hoy && Date.parse(hoy) - Date.parse(fin) <= DIAS_OPINION * 86_400_000
