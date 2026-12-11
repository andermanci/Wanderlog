import { useCallback, useEffect, useState } from 'react'
import { MapPin, MapPinned, Search, X } from 'lucide-react'
import { Button, IconButton, Input, Notice, Row, RowList } from '@/design'
import { BaseMap, MapMarker, goTo, type WMap } from '@/features/maps'
import { reverseGeocode } from '@/lib/geocode'
import { hasPlacesSearch, searchPlaces } from '@/lib/googlePlaces'
import { cn } from '@/lib/utils'
import { PanelFooter } from './PanelFooter'

export interface LatLng { lat: number; lng: number }

/** Lo que Google sabe del sitio elegido, además de dónde está. */
export interface PlaceMeta { photoUrl?: string | null }

interface LocationFieldProps {
  label: string
  value?: string
  placeholder?: string
  /** Abre el paso de elegir ubicación (lo pinta el mismo panel con `LocationPickerStep`). */
  onOpen: () => void
  onClear: () => void
}

/**
 * El campo del formulario: enseña la ubicación elegida y, al pulsarlo, lleva
 * al paso de buscarla. No es un campo de texto: una ubicación escrita a mano
 * no tendría coordenadas y no saldría en el mapa.
 */
export function LocationField({ label, value, placeholder = 'Buscar un sitio o una dirección', onOpen, onClear }: LocationFieldProps) {
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-foreground">{label}</p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpen}
          aria-label={value ? `${label}: ${value}. Cambiar` : `${label}: elegir`}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-md border border-input bg-card px-3.5 py-2 text-left text-[0.9375rem] transition-[border-color,box-shadow] duration-150 hover:border-border-strong focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/20"
        >
          <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className={cn('min-w-0 flex-1 truncate', !value && 'text-muted-foreground/70')}>{value || placeholder}</span>
        </button>
        {value && (
          <IconButton label={`Quitar ${label.toLowerCase()}`} onClick={onClear}><X /></IconButton>
        )}
      </div>
    </div>
  )
}

interface Pending { address: string; lat?: number; lng?: number; photoUrl?: string | null }
interface SearchHit { name: string; address: string; lat: number; lng: number; photoUrl?: string | null }

interface LocationPickerStepProps {
  /** La ubicación que ya había, para partir de ella. */
  initial?: string
  initialCoords?: LatLng | null
  /** Hacia dónde sesgar la búsqueda si no hay nada elegido. */
  center?: LatLng
  onPick: (address: string, coords: LatLng | null, meta: PlaceMeta) => void
  onCancel: () => void
}

/**
 * Paso «elegir ubicación» del panel de actividad: buscar en Google Places o
 * tocar el punto exacto en el mapa. No necesita ningún proveedor alrededor: la
 * búsqueda carga Google por su cuenta y el mapa es el de la app (`BaseMap`).
 * Pinta sus botones en el pie del panel.
 */
export function LocationPickerStep({ initial, initialCoords, center, onPick, onCancel }: LocationPickerStepProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchHit[]>([])
  const [status, setStatus] = useState<'idle' | 'searching' | 'empty' | 'error'>('idle')
  const [pending, setPending] = useState<Pending | null>(
    initial ? { address: initial, lat: initialCoords?.lat, lng: initialCoords?.lng } : null,
  )
  const [mapInstance, setMapInstance] = useState<WMap | null>(null)
  // Casi siempre basta con buscar y elegir de la lista: el mapa solo se monta
  // si la persona lo pide (ya no se factura, pero así el paso abre más ligero).
  const [showMap, setShowMap] = useState(false)

  // El mapa mide su contenedor al arrancar; si el panel aún se estaba animando
  // puede quedar encogido. Se le pide que se vuelva a medir tras la animación.
  useEffect(() => {
    if (!mapInstance) return
    const t = setTimeout(() => mapInstance.resize(), 250)
    return () => clearTimeout(t)
  }, [mapInstance])

  // Solo se busca al pulsar «Buscar» o Intro (no mientras se escribe): cada
  // consulta cuenta contra la cuota diaria de Google.
  const search = useCallback(async () => {
    const q = query.trim()
    if (!q) return
    // Sin mapa montado, la búsqueda se sesga hacia lo ya elegido o el centro dado.
    const mapCentre = mapInstance?.getCenter()
    const bias = mapCentre
      ? { lat: mapCentre.lat, lng: mapCentre.lng }
      : (pending?.lat != null && pending.lng != null ? { lat: pending.lat, lng: pending.lng } : center)
    setStatus('searching')
    try {
      const found = await searchPlaces(q, { bias, max: 8, photos: true })
      const hits: SearchHit[] = found.map(p => ({
        name: p.name,
        address: p.formatted_address || p.name,
        lat: p.lat,
        lng: p.lng,
        photoUrl: p.photoUrl ?? null,
      }))
      setResults(hits)
      setStatus(hits.length ? 'idle' : 'empty')
    } catch {
      setResults([])
      setStatus('error')
    }
  }, [query, mapInstance, pending, center])

  function choose(hit: SearchHit) {
    setPending({ address: hit.address, lat: hit.lat, lng: hit.lng, photoUrl: hit.photoUrl })
    setResults([])
    if (mapInstance) goTo(mapInstance, { lat: hit.lat, lng: hit.lng }, 15)
  }

  async function handleMapClick(ll: LatLng) {
    let address = `${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)}`
    try {
      const found = await reverseGeocode(ll)
      if (found) address = found
    } catch { /* sin dirección: se usan las coordenadas */ }
    setPending({ address, lat: ll.lat, lng: ll.lng })
  }

  const hasPoint = pending?.lat != null && pending.lng != null
  // Si el centro (el destino del viaje) llega con el mapa ya abierto y aún no
  // hay punto elegido, el mapa se va allí.
  useEffect(() => {
    if (mapInstance && center && !hasPoint) mapInstance.jumpTo({ center: [center.lng, center.lat] })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al llegar el centro o el mapa
  }, [mapInstance, center?.lat, center?.lng])

  const mapCenter = hasPoint ? { lat: pending.lat!, lng: pending.lng! } : center ?? { lat: 40.4168, lng: -3.7038 }

  return (
    <div className="space-y-4">
      {/* Sin clave de Google no hay buscador por nombre, pero el mapa sí funciona. */}
      {!hasPlacesSearch && (
        <Notice tone="neutral">El buscador de sitios no está configurado. Puedes marcar el punto en el mapa.</Notice>
      )}
      <form
        className={cn('flex gap-2', !hasPlacesSearch && 'hidden')}
        onSubmit={e => { e.preventDefault(); e.stopPropagation(); void search() }}
      >
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            autoFocus
            type="search"
            aria-label="Buscar un sitio o una dirección"
            placeholder="Nombre del sitio o dirección"
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button type="submit" variant="secondary" loading={status === 'searching'} disabled={!query.trim()}>
          Buscar
        </Button>
      </form>

      {results.length > 0 && (
        <RowList>
          {results.map((r, i) => (
            <Row key={i} icon={MapPin} tone="place" title={r.name || r.address} subtitle={r.name ? r.address : undefined} onClick={() => choose(r)} />
          ))}
        </RowList>
      )}
      {status === 'empty' && (
        <Notice tone="neutral">No hemos encontrado nada con ese nombre. Prueba con otras palabras o elige el punto en el mapa.</Notice>
      )}
      {status === 'error' && (
        <Notice tone="warning">Ahora mismo no se puede buscar. Inténtalo dentro de un rato o elige el punto en el mapa.</Notice>
      )}

      {pending?.address && (
        <div data-tone="primary" className="flex items-start gap-3 rounded-xl border border-tone-line bg-tone-soft px-4 py-3">
          <MapPin className="mt-0.5 size-5 shrink-0 text-tone" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Ubicación elegida</p>
            <p className="break-words text-[0.9375rem]">{pending.address}</p>
          </div>
        </div>
      )}

      <div className="h-72 overflow-hidden rounded-xl border border-border">
        {showMap ? (
          <BaseMap
            center={mapCenter}
            zoom={hasPoint ? 15 : 11}
            onReady={setMapInstance}
            onClick={handleMapClick}
            zoomControl
            className="size-full"
          >
            {hasPoint && (
              <MapMarker lat={pending.lat!} lng={pending.lng!} anchor="bottom">
                <PointPin />
              </MapMarker>
            )}
          </BaseMap>
        ) : (
          <button
            type="button"
            onClick={() => setShowMap(true)}
            className="flex size-full flex-col items-center justify-center gap-2 bg-sunken text-muted-foreground transition-colors hover:text-foreground"
          >
            <MapPinned className="size-6" aria-hidden="true" />
            <span className="text-[0.9375rem] font-medium text-foreground">Elegir en el mapa</span>
            <span className="text-sm">Para marcar el punto exacto con el dedo</span>
          </button>
        )}
      </div>
      {showMap && <p className="text-sm text-muted-foreground">Toca el mapa donde quieras poner el punto.</p>}

      <PanelFooter>
        <Button variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button
          variant="primary"
          disabled={!pending?.address}
          onClick={() => pending?.address && onPick(
            pending.address,
            pending.lat != null && pending.lng != null ? { lat: pending.lat, lng: pending.lng } : null,
            { photoUrl: pending.photoUrl ?? null },
          )}
        >
          Usar esta ubicación
        </Button>
      </PanelFooter>
    </div>
  )
}

/** Gota del color principal: la punta cae exacta sobre el punto elegido. */
function PointPin() {
  return (
    <div data-tone="primary" className="h-[42px] w-8 text-tone drop-shadow-md">
      <svg width="32" height="42" viewBox="0 0 32 42" aria-hidden="true">
        <path
          d="M16 1 C7.7 1 1 7.7 1 16 C1 26 16 41 16 41 C16 41 31 26 31 16 C31 7.7 24.3 1 16 1 Z"
          fill="currentColor" strokeWidth={2} className="stroke-card"
        />
        <circle cx="16" cy="16" r="5" className="fill-card" />
      </svg>
    </div>
  )
}
