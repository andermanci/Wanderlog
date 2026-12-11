import type { GeoPoint } from '@/lib/travelTime'

// Direcciones ↔ coordenadas SIN Google: Photon (photon.komoot.io), un buscador
// sobre datos de OpenStreetMap, gratis y sin clave. El resultado no cambia
// nunca, así que todo pasa por la caché persistida de react-query con staleTime
// infinito: la misma dirección se resuelve una sola vez por dispositivo.

const PHOTON = 'https://photon.komoot.io'

interface PhotonFeature {
  geometry: { coordinates: [number, number] }
  properties: {
    name?: string; street?: string; housenumber?: string; postcode?: string
    locality?: string; district?: string; city?: string; county?: string; state?: string; country?: string
    /** house, street, locality, district, city, county, state, country… */
    type?: string
  }
}

async function photon(path: string): Promise<PhotonFeature[]> {
  const res = await fetch(`${PHOTON}${path}`)
  if (!res.ok) throw new Error(`Photon ${res.status}`)
  const body = await res.json() as { features?: PhotonFeature[] }
  return body.features ?? []
}

export const geocodeKey = (address: string) => ['geocode', address.trim().toLowerCase()] as const

export const geocodeQueryOptions = (address: string) => ({
  queryKey: geocodeKey(address),
  queryFn: () => geocodeAddress(address),
  staleTime: Infinity,
  gcTime: 1000 * 60 * 60 * 24 * 60,
})

export interface GeocodeHit {
  point: GeoPoint
  /** El resultado es solo la ciudad, la región o el país: «no encontré tu sitio, te dejo la zona». */
  vague: boolean
}

const VAGUE_TYPES = ['city', 'district', 'locality', 'county', 'state', 'country', 'region']

/** Como geocodeAddress, pero dice además si el resultado es fiable como punto exacto. */
export async function geocodeDetailed(address: string, near?: GeoPoint | null): Promise<GeocodeHit | null> {
  const bias = near ? `&lat=${near.lat}&lon=${near.lng}` : ''
  const [f] = await photon(`/api/?q=${encodeURIComponent(address)}&limit=1${bias}`)
  if (!f) return null
  const [lng, lat] = f.geometry.coordinates
  return { point: { lat, lng }, vague: VAGUE_TYPES.includes(f.properties.type ?? '') }
}

// Devuelve null si la dirección no existe (resultado válido y cacheable);
// cualquier otro fallo se propaga para que react-query no lo cachee como bueno.
export async function geocodeAddress(address: string): Promise<GeoPoint | null> {
  return (await geocodeDetailed(address))?.point ?? null
}

/** De un punto del mapa a una dirección legible («Calle y número, Ciudad, País»), o null. */
export async function reverseGeocode(point: GeoPoint): Promise<string | null> {
  const [f] = await photon(`/reverse?lat=${point.lat}&lon=${point.lng}&limit=1`)
  if (!f) return null
  const p = f.properties
  const street = [p.street, p.housenumber].filter(Boolean).join(' ')
  const parts = [p.name && p.name !== p.street ? p.name : null, street || null, p.city ?? p.locality ?? p.county, p.country]
  const label = parts.filter(Boolean).join(', ')
  return label || null
}
