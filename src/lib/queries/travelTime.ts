import { useMemo } from 'react'
import { useQueries, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { legQueryOptions } from '@/lib/routing'
import type { Activity, ItineraryDay } from '@/types/database'
import {
  chooseMode, entryPoint, exitPoint, haversineKm, pairKey,
  type GeoPoint, type TravelLeg, type TravelMode,
} from '@/lib/travelTime'

export interface PendingLeg {
  fromId: string
  toId: string
  mode: TravelMode
  origin: GeoPoint
  destination: GeoPoint
}

// Tramos entre paradas consecutivas de un día con coordenadas válidas, con
// el modo ya decidido (línea recta, sin llamar a la API todavía).
export function legsForDay(items: Activity[]): PendingLeg[] {
  const legs: PendingLeg[] = []
  for (let i = 0; i < items.length - 1; i++) {
    const origin = exitPoint(items[i])
    const destination = entryPoint(items[i + 1])
    if (!origin || !destination) continue
    const mode = chooseMode(haversineKm(origin, destination))
    if (!mode) continue
    legs.push({ fromId: items[i].id, toId: items[i + 1].id, mode, origin, destination })
  }
  return legs
}

// Cambia si cambia el orden del día o las coordenadas de alguna parada
// (fuerza recalcular solo ese día tras un drag&drop).
function daySignature(items: Activity[]): string {
  return items.map(a => {
    const p = exitPoint(a) ?? entryPoint(a)
    return `${a.id}:${p ? `${p.lat.toFixed(5)},${p.lng.toFixed(5)}` : '-'}`
  }).join('|')
}

// Un trayecto = una consulta al servicio de rutas (OpenStreetMap, ver
// src/lib/routing.ts), cacheada por coordenadas: aquí solo se piden las que
// este dispositivo no conoce todavía. Un trayecto que falla (sin red) se queda
// sin resolver y se reintenta más tarde; uno sin ruta posible no se repite.
async function fetchDayLegs(legs: PendingLeg[], qc: QueryClient): Promise<Record<string, TravelLeg>> {
  const result: Record<string, TravelLeg> = {}
  for (const leg of legs) {
    if (leg.mode === 'TRANSIT') continue
    const data = await qc.fetchQuery(legQueryOptions(leg.origin, leg.destination, leg.mode)).catch(() => null)
    if (data) result[pairKey(leg.fromId, leg.toId)] = data
  }
  return result
}

interface UseTripTravelTimesParams {
  days: ItineraryDay[] | undefined
  combinedItemsFor: (dayId: string) => Activity[]
  collapsedDays: Set<string>
}

// Tiempos de viaje andando/en coche entre paradas consecutivas de cada día
// del itinerario. Cachea por día (staleTime infinito: solo se recalcula si
// cambia el orden o las coordenadas de ese día) y no gasta llamadas en días
// colapsados. Devuelve un Map<pairKey(fromId,toId), TravelLeg> con todos los
// días juntos.
// Los trayectos que no han llegado (un corte de red a media consulta) se vuelven a pedir pasado este rato. Antes el día se
// daba por calculado para siempre y ese trayecto no volvía a salir.
const RETRY_MISSING_MS = 1000 * 60 * 10

export function useTripTravelTimes({ days, combinedItemsFor, collapsedDays }: UseTripTravelTimesParams) {
  const qc = useQueryClient()
  const results = useQueries({
    queries: (days ?? []).map(day => {
      const items = combinedItemsFor(day.id)
      const legs = legsForDay(items)
      const signature = daySignature(items)
      const queryKey = ['travelTimes', day.id, signature] as const
      const missingIn = (data: Record<string, TravelLeg> | undefined) =>
        legs.filter(l => !data?.[pairKey(l.fromId, l.toId)])
      return {
        queryKey,
        // Solo se piden los trayectos que faltan; los que ya se
        // tienen se conservan, también si esta tanda vuelve a fallar.
        queryFn: async () => {
          const previous = qc.getQueryData<Record<string, TravelLeg>>(queryKey) ?? {}
          const fetched = await fetchDayLegs(missingIn(previous), qc)
          return { ...previous, ...fetched }
        },
        enabled: legs.length > 0 && !collapsedDays.has(day.id),
        staleTime: (query: { state: { data?: unknown } }) =>
          missingIn(query.state.data as Record<string, TravelLeg> | undefined).length === 0 ? Infinity : RETRY_MISSING_MS,
        gcTime: 1000 * 60 * 60 * 24 * 7,
      }
    }),
  })

  return useMemo(() => {
    const map = new Map<string, TravelLeg>()
    results.forEach(r => {
      if (r.data) Object.entries(r.data).forEach(([k, v]) => map.set(k, v))
    })
    return map
  }, [results])
}
