import type { Tone } from '@/design'
import { destinoPorNombre } from '@/features/request/destinos'
import type { RequestStatus } from '@/types/database'
import { nochesEntre, nombreMes, type Contestado } from '../../../supabase/functions/_shared/tripRequest'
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
