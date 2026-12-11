import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { RouteLine, fitPoints, type WMap } from '@/features/maps'
import { pathQueryOptions } from '@/lib/routing'
import type { RoutePoint } from '@/lib/route'
import type { TravelMode } from './types'

interface Props {
  map: WMap | null
  stops: RoutePoint[]
  mode: TravelMode
  /** Color de la línea, ya resuelto (el mapa no entiende variables CSS). */
  color: string
}

// Dibuja el recorrido del plan sobre el mapa. Las paradas llegan ya con
// coordenadas (useBackfillRoutePoints las geocodifica y las guarda una vez).
// 1) Traza la ruta por calles (servicio de rutas de OpenStreetMap, cacheada).
// 2) Si no hay ruta, dibuja una línea recta discontinua que las conecta.
export function MapDirections({ map, stops, mode, color }: Props) {
  const pts = stops
    .slice(0, 25)
    .filter((p): p is RoutePoint & { lat: number; lng: number } => p.lat != null && p.lng != null)
    .map(p => ({ lat: p.lat, lng: p.lng }))
  // Quita paradas consecutivas casi idénticas.
  const uniq = pts.filter((p, i) =>
    i === 0 || Math.abs(p.lat - pts[i - 1].lat) > 1e-4 || Math.abs(p.lng - pts[i - 1].lng) > 1e-4)

  const { data, isError, isFetched } = useQuery({ ...pathQueryOptions(uniq, mode), enabled: uniq.length >= 2, retry: 1 })
  const noRoute = isFetched && (isError || data === null || !data?.path)

  // Al tener el trazado (o saber que no lo hay), encuadra el recorrido y avisa
  // si lo que se ve es solo una aproximación.
  useEffect(() => {
    if (!map || !isFetched || uniq.length < 2) return
    // Arriba: buscador, chips de día y selector a pie/en coche. Abajo: la agenda del día.
    fitPoints(map, uniq, { top: 200, bottom: 210, left: 56, right: 56 })
    if (noRoute) {
      toast.info(mode === 'WALKING'
        ? 'Recorrido aproximado: no hay ruta a pie entre todas las paradas.'
        : 'Recorrido aproximado: no hay ruta por carretera entre todas las paradas.')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una vez por recorrido resuelto
  }, [map, isFetched, noRoute])

  if (uniq.length < 2 || !isFetched) return null
  return noRoute
    ? <RouteLine id="recorrido" points={uniq} color={color} width={4} dashed />
    : <RouteLine id="recorrido" path={data!.path} color={color} width={5} casing />
}
