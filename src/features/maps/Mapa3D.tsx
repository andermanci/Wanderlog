import { useEffect, useRef, useState, type ReactNode } from 'react'
import MapGL, { AttributionControl, Layer, Marker, Source } from 'react-map-gl/maplibre'
import type { StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { LatLng, WMap } from './BaseMap'

// El mapa «de avión»: satélite sobre relieve, con el globo entero al alejarse.
// Es para enseñar un viaje, no para orientarse en una calle (eso es BaseMap).
// Satélite: Sentinel-2 sin nubes de EOX, la edición de 2016, que es la de
// licencia CC BY 4.0 (las posteriores no permiten uso comercial). Relieve:
// Terrain Tiles, datos abiertos en AWS. Los dos, sin clave.
const ESTILO: StyleSpecification = {
  version: 8,
  projection: { type: 'globe' },
  sources: {
    satelite: {
      type: 'raster', tileSize: 256, maxzoom: 13,
      tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg'],
      attribution: '<a href="https://cloudless.eox.at" target="_blank" rel="noreferrer">Sentinel-2 cloudless</a> de EOX (Copernicus 2016)',
    },
    relieve: {
      type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 12,
      tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
      attribution: '<a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noreferrer">Terrain Tiles</a>',
    },
  },
  layers: [
    { id: 'mar', type: 'background', paint: { 'background-color': '#0d2a45' } },
    { id: 'satelite', type: 'raster', source: 'satelite', paint: { 'raster-saturation': 0.22, 'raster-contrast': 0.08, 'raster-brightness-min': 0.04 } },
  ],
  terrain: { source: 'relieve', exaggeration: 1.7 },
  sky: {
    'sky-color': '#5aa9e6', 'horizon-color': '#dcecf7', 'fog-color': '#e8f1f8', 'sky-horizon-blend': 0.6, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.85,
    'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 5, 0.8, 8, 0],
  },
}

export interface Pin3D extends LatLng { id: string; contenido: ReactNode; z?: number; pulsable?: boolean }
export interface Enfoque {
  /** Cambiarla es lo que hace volar la cámara. */
  clave: string
  puntos: LatLng[]
  zoom: number
  inclinacion?: number
  rumbo?: number
  /** Al llegar, da la vuelta despacio alrededor. */
  giro?: boolean
}

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** El camino más corto sobre la Tierra entre dos puntos, para que un vuelo se vea como un arco. */
function arco(a: LatLng, b: LatLng, n = 48): [number, number][] {
  const r = Math.PI / 180, v = (p: LatLng) => [Math.cos(p.lat * r) * Math.cos(p.lng * r), Math.cos(p.lat * r) * Math.sin(p.lng * r), Math.sin(p.lat * r)]
  const A = v(a), B = v(b), w = Math.acos(Math.min(1, Math.max(-1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])))
  if (w < 1e-6) return [[a.lng, a.lat], [b.lng, b.lat]]
  let antes = a.lng
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, p = Math.sin((1 - t) * w) / Math.sin(w), q = Math.sin(t * w) / Math.sin(w)
    const [x, y, z] = A.map((c, k) => p * c + q * B[k])
    let lng = Math.atan2(y, x) / r
    // Sin saltos al cruzar el Pacífico.
    while (lng - antes > 180) lng -= 360
    while (lng - antes < -180) lng += 360
    antes = lng
    return [lng, Math.atan2(z, Math.hypot(x, y)) / r]
  })
}

/** Una línea que se va dibujando de parada en parada. */
function Trazo({ puntos, color }: { puntos: LatLng[]; color: string }) {
  const clave = JSON.stringify(puntos.map(p => [p.lat, p.lng]))
  const [coords, setCoords] = useState<[number, number][]>([])
  useEffect(() => {
    const ps = (JSON.parse(clave) as [number, number][]).map(([lat, lng]) => ({ lat, lng }))
    const todo = ps.slice(1).flatMap((p, i) => arco(ps[i], p, 24))
    let cuadro = 0
    const t0 = performance.now(), dura = quieto() ? 0 : 2200
    const paso = () => {
      const k = dura ? Math.min(1, (performance.now() - t0) / dura) : 1
      setCoords(todo.slice(0, Math.max(2, Math.ceil(todo.length * k))))
      if (k < 1) cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(cuadro)
  }, [clave])
  if (coords.length < 2) return null
  return (
    <Source id="trazo" type="geojson" data={{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } }}>
      <Layer id="trazo-halo" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': '#fff', 'line-width': 7, 'line-opacity': 0.85 }} />
      <Layer id="trazo-linea" type="line" layout={{ 'line-cap': 'round', 'line-join': 'round' }} paint={{ 'line-color': color, 'line-width': 3.5 }} />
    </Source>
  )
}

export interface Tapado { left?: number; right?: number; bottom?: number }
const NADA: Tapado = {}

/** Un apoyo: lo que cuenta está siempre también en texto al lado. */
export function Mapa3D({ enfoque, pines, linea, color, tapado = NADA, interactivo, alPulsar, alFallar }: {
  enfoque: Enfoque; pines: Pin3D[]; linea: LatLng[]; color: string
  /** Píxeles que tapa lo que va encima: el centro se corre a lo que se ve. */
  tapado?: Tapado
  interactivo?: boolean
  alPulsar?: (id: string) => void
  alFallar?: () => void
}) {
  const [mapa, setMapa] = useState<WMap | null>(null)
  const { left = 0, right = 0, bottom = 0 } = tapado
  const ultimo = useRef(enfoque)
  useEffect(() => { ultimo.current = enfoque })
  useEffect(() => {
    const e = ultimo.current
    if (!mapa || !e.puntos.length) return
    const volar = () => {
      const lngs = e.puntos.map(p => p.lng), lats = e.puntos.map(p => p.lat)
      const pitch = e.inclinacion ?? 0, bearing = e.rumbo ?? 0
      mapa.setPadding({ top: 0, bottom, left, right })
      const borde = mapa.getContainer().clientWidth < 700 ? 44 : 80
      const cam = mapa.cameraForBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: borde, maxZoom: e.zoom, bearing, pitch })
      const donde = { center: cam?.center ?? [lngs[0], lats[0]] as [number, number], zoom: Math.min(cam?.zoom ?? e.zoom, e.zoom), pitch, bearing }
      if (quieto()) mapa.jumpTo(donde)
      else mapa.flyTo({ ...donde, duration: 3000, curve: 1.3 })
    }
    volar()
    const girar = () => { if (e.giro && !quieto() && !document.hidden) mapa.easeTo({ bearing: mapa.getBearing() + 50, duration: 60_000, easing: t => t }) }
    mapa.once('moveend', girar)
    return () => { mapa.off('moveend', girar) }
  }, [mapa, enfoque.clave, left, right, bottom])
  // En el móvil el crédito ocupa todo el ancho: se queda en su botón «i», que lo abre.
  const caja = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!mapa || mapa.getContainer().clientWidth >= 700) return
    const plegar = () => { const d = caja.current?.querySelector('.maplibregl-ctrl-attrib'); d?.classList.remove('maplibregl-compact-show'); d?.removeAttribute('open') }
    plegar()
    mapa.once('idle', plegar)
    return () => { mapa.off('idle', plegar) }
  }, [mapa])
  const c = enfoque.puntos[0] ?? { lat: 30, lng: 0 }
  return (
    <div ref={caja} role="group" aria-label="Mapa del viaje" className="size-full bg-[radial-gradient(circle_at_40%_45%,#1d3468,#0b1430_70%)]">
      <MapGL
        initialViewState={{ longitude: c.lng - 50, latitude: c.lat * 0.6, zoom: 1.2 }}
        mapStyle={ESTILO} interactive={!!interactivo} maxPitch={75} maxZoom={14.5} attributionControl={false}
        onLoad={e => setMapa(e.target)} onError={e => { if (/webgl/i.test(e.error?.message ?? '')) alFallar?.() }}
        style={{ width: '100%', height: '100%' }}
      >
        <AttributionControl compact position={right ? 'bottom-left' : 'top-right'} />
        {mapa && linea.length > 1 && <Trazo puntos={linea} color={color} />}
        {mapa && pines.map(p => (
          <Marker key={p.id} latitude={p.lat} longitude={p.lng} anchor="bottom" style={{ zIndex: p.z ?? 1 }} onClick={p.pulsable ? e => { e.originalEvent.stopPropagation(); alPulsar?.(p.id) } : undefined}>
            {p.contenido}
          </Marker>
        ))}
      </MapGL>
    </div>
  )
}
