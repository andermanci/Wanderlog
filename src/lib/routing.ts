import type { GeoPoint, TravelLeg } from '@/lib/travelTime'

// Rutas a pie y en coche SIN Google: el servidor público de OSRM que mantiene
// FOSSGIS sobre datos de OpenStreetMap (routing.openstreetmap.de). Es gratis y
// no pide clave, a cambio de un uso razonable: por eso las peticiones van de
// una en una y todo lo calculado se guarda para no volver a pedirlo.
//
// Antes esto era Google Directions: cada apertura del Plan lanzaba una consulta
// facturable por trayecto, y fue lo que agotó la cuota diaria varias veces.

export type RouteMode = 'WALKING' | 'DRIVING'

const SERVERS: Record<RouteMode, string> = {
  WALKING: 'https://routing.openstreetmap.de/routed-foot/route/v1/foot',
  DRIVING: 'https://routing.openstreetmap.de/routed-car/route/v1/driving',
}

export interface RouteResult {
  distanceMeters: number
  durationSeconds: number
  /** El trazado por calles, como pares [lng, lat] (solo si se pidió). */
  path: [number, number][] | null
}

// Cola: una petición cada vez, con un respiro entre ellas. El servicio es
// compartido y gratuito; no se le lanza una ráfaga por cada día del viaje.
let queue: Promise<unknown> = Promise.resolve()
const GAP_MS = 120
function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job)
  queue = run.then(() => new Promise(r => setTimeout(r, GAP_MS)), () => new Promise(r => setTimeout(r, GAP_MS)))
  return run
}

/**
 * Ruta que pasa por `points` en orden. Devuelve null si no existe (un tramo por
 * mar, por ejemplo): es un resultado válido y se puede guardar. Si falla la red
 * o el servidor, LANZA, para que nadie guarde «no hay ruta» por un corte.
 */
export function fetchRoute(points: GeoPoint[], mode: RouteMode, withPath = false): Promise<RouteResult | null> {
  return enqueue(async () => {
    const coords = points.map(p => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';')
    const url = `${SERVERS[mode]}/${coords}?overview=${withPath ? 'full' : 'false'}&geometries=geojson`
    const res = await fetch(url)
    // 400 con code NoRoute/NoSegment = no hay camino entre esos puntos.
    const body = await res.json().catch(() => null) as {
      code?: string
      routes?: { distance: number; duration: number; geometry?: { coordinates: [number, number][] } }[]
    } | null
    if (body?.code === 'NoRoute' || body?.code === 'NoSegment') return null
    if (!res.ok || body?.code !== 'Ok' || !body.routes?.[0]) throw new Error(`Rutas: ${res.status} ${body?.code ?? ''}`)
    const r = body.routes[0]
    return {
      distanceMeters: Math.round(r.distance),
      durationSeconds: Math.round(r.duration),
      path: withPath ? r.geometry?.coordinates ?? null : null,
    }
  })
}

const round = (p: GeoPoint) => `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`

/**
 * Un trayecto entre dos puntos, cacheado POR COORDENADAS (no por día ni por
 * actividad): reordenar el plan o mover una visita de día no vuelve a pedir los
 * trayectos que ya se conocen. La caché de react-query está persistida en el
 * dispositivo, así que tampoco se repiten al reabrir la app.
 */
export const legQueryOptions = (origin: GeoPoint, destination: GeoPoint, mode: RouteMode) => ({
  queryKey: ['routeLeg', mode, round(origin), round(destination)] as const,
  queryFn: async (): Promise<TravelLeg | null> => {
    const r = await fetchRoute([origin, destination], mode)
    return r ? { mode, distanceMeters: r.distanceMeters, durationSeconds: r.durationSeconds } : null
  },
  staleTime: Infinity,
  gcTime: 1000 * 60 * 60 * 24 * 60,
})

/** El trazado de un recorrido entero (para dibujarlo en el mapa), cacheado igual. */
export const pathQueryOptions = (points: GeoPoint[], mode: RouteMode) => ({
  queryKey: ['routePath', mode, points.map(round).join('|')] as const,
  queryFn: () => fetchRoute(points, mode, true),
  staleTime: Infinity,
  gcTime: 1000 * 60 * 60 * 24 * 30,
})
