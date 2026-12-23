// Lo ÚNICO que queda de Google Maps en la app: buscar un sitio por su nombre
// (y traer su foto). Es donde Google sigue siendo claramente mejor: restaurantes,
// hoteles y tiendas, con valoración y foto. El mapa, las rutas y las direcciones
// ya no pasan por Google (ver features/maps, lib/routing y lib/geocode).
//
// El script de Google se descarga la PRIMERA vez que alguien busca, no al abrir
// la app ni el Plan: sin búsqueda no hay ni una petición a Google. Y no se crea
// ningún mapa de Google, que es lo que se factura por carga.

const KEY = import.meta.env.VITE_GOOGLE_MAPS_BROWSER_KEY ?? ''

export const hasPlacesSearch = !!KEY

let loading: Promise<google.maps.PlacesLibrary> | null = null

function loadPlaces(): Promise<google.maps.PlacesLibrary> {
  if (!KEY) return Promise.reject(new Error('Falta la clave de Google para buscar sitios'))
  loading ??= new Promise<google.maps.PlacesLibrary>((resolve, reject) => {
    const ready = () => (google.maps.importLibrary('places') as Promise<google.maps.PlacesLibrary>).then(resolve, reject)
    if (typeof google !== 'undefined' && google.maps && 'importLibrary' in google.maps) { ready(); return }
    const cb = '__wanderlogPlaces'
    ;(window as unknown as Record<string, unknown>)[cb] = ready
    const s = document.createElement('script')
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY)}&v=weekly&loading=async&libraries=places&callback=${cb}`
    s.async = true
    s.onerror = () => reject(new Error('No se ha podido cargar el buscador de Google'))
    document.head.appendChild(s)
  }).catch(err => { loading = null; throw err })
  return loading
}

export interface PlaceHit {
  place_id: string
  name: string
  formatted_address: string
  lat: number
  lng: number
  rating?: number
  types: string[]
  website?: string
  url?: string
  /** Foto del sitio (URL de Google: hay que rehospedarla, ver rehostPlacePhoto). Solo si se pidió. */
  photoUrl?: string | null
}

interface SearchOptions {
  /** Centro aproximado para priorizar resultados cercanos. */
  bias?: { lat: number; lng: number } | null
  max?: number
  /** Pedir también la foto. Sube el coste de la consulta: solo donde se vaya a usar. */
  photos?: boolean
  /** Pedir valoración, web y enlace de Google Maps. */
  details?: boolean
}

/** La foto de un sitio del que ya se sabe el place_id (URL de Google: hay que copiarla). */
export async function placePhoto(placeId: string): Promise<string | null> {
  const lib = await loadPlaces()
  const p = new lib.Place({ id: placeId })
  await p.fetchFields({ fields: ['photos'] })
  return (p.photos?.[0] as unknown as { getURI?: (o: { maxWidthPx: number }) => string })?.getURI?.({ maxWidthPx: 1000 }) ?? null
}

/** Places Text Search. Cada llamada es una consulta facturable: quien la use debe cachearla. */
export async function searchPlaces(query: string, { bias, max = 8, photos, details }: SearchOptions = {}): Promise<PlaceHit[]> {
  const lib = await loadPlaces()
  // 'id' no se pide: viene siempre, y pedirlo ha llegado a dar error.
  const fields = ['displayName', 'formattedAddress', 'location', 'types']
  if (details) fields.push('rating', 'websiteURI', 'googleMapsURI')
  if (photos) fields.push('photos')
  const { places } = await lib.Place.searchByText({
    textQuery: query,
    fields,
    maxResultCount: max,
    ...(bias ? { locationBias: bias } : {}),
  })
  return (places ?? []).filter(p => p.location && p.id).map(p => {
    let photoUrl: string | null = null
    if (photos) {
      // API nueva: getURI({maxWidthPx}); los tipos instalados aún no lo recogen.
      try { photoUrl = (p.photos?.[0] as unknown as { getURI?: (o: { maxWidthPx: number }) => string })?.getURI?.({ maxWidthPx: 800 }) ?? null } catch { photoUrl = null }
    }
    return {
      place_id: p.id,
      name: p.displayName ?? '',
      formatted_address: p.formattedAddress ?? '',
      lat: p.location!.lat(),
      lng: p.location!.lng(),
      rating: details ? p.rating ?? undefined : undefined,
      types: p.types ?? [],
      website: details ? p.websiteURI ?? undefined : undefined,
      url: details ? p.googleMapsURI ?? undefined : undefined,
      photoUrl: photos ? photoUrl : undefined,
    }
  })
}
