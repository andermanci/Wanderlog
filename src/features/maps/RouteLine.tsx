import { Layer, Source } from 'react-map-gl/maplibre'
import type { LatLng } from './BaseMap'

interface RouteLineProps {
  /** Identificador único dentro del mapa. */
  id: string
  /** Los puntos de la línea, en orden. */
  points?: LatLng[]
  /** O el trazado ya resuelto como pares [lng, lat] (el del servicio de rutas). */
  path?: [number, number][] | null
  /** Color ya resuelto (hex o rgb): el mapa no entiende variables CSS. */
  color: string
  width?: number
  /** Línea discontinua: «orden de las paradas», no ruta por calles. */
  dashed?: boolean
  /** Borde claro por debajo, para que destaque sobre el mapa. */
  casing?: boolean
  opacity?: number
}

/** Una línea sobre el mapa: el recorrido por calles o la unión recta de unas paradas. */
export function RouteLine({ id, points, path, color, width = 4, dashed, casing, opacity = 0.95 }: RouteLineProps) {
  const coordinates = path ?? (points ?? []).map(p => [p.lng, p.lat] as [number, number])
  if (coordinates.length < 2) return null
  return (
    <Source id={id} type="geojson" data={{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates } }}>
      {casing && (
        <Layer
          id={`${id}-borde`} type="line"
          layout={{ 'line-cap': 'round', 'line-join': 'round' }}
          paint={{ 'line-color': '#ffffff', 'line-width': width + 3.5, 'line-opacity': 0.9 }}
        />
      )}
      <Layer
        id={`${id}-linea`} type="line"
        layout={{ 'line-cap': dashed ? 'butt' : 'round', 'line-join': 'round' }}
        paint={{
          'line-color': color, 'line-width': width, 'line-opacity': opacity,
          ...(dashed ? { 'line-dasharray': [1.6, 1.6] } : {}),
        }}
      />
    </Source>
  )
}
