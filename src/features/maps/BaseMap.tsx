import { useSyncExternalStore, type ReactNode } from 'react'
import MapGL, { Marker, NavigationControl, type MapLayerMouseEvent } from 'react-map-gl/maplibre'
import type { Map as MapLibreMap } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { cn } from '@/lib/utils'

// El mapa de la app: MapLibre pintando mapas de OpenStreetMap servidos por
// OpenFreeMap. Gratis, sin clave y sin límite por carga: abrir un mapa ya no
// cuesta nada (con Google cada carga contaba). TODOS los mapas de la app salen
// de este componente.

export type WMap = MapLibreMap
export interface LatLng { lat: number; lng: number }

const STYLES = {
  light: 'https://tiles.openfreemap.org/styles/liberty',
  dark: 'https://tiles.openfreemap.org/styles/dark',
}

// El tema lo decide la clase .dark de <html> (Ajustes → Apariencia), no el sistema.
function subscribeTheme(onChange: () => void) {
  const obs = new MutationObserver(onChange)
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => obs.disconnect()
}
function useIsDark() {
  return useSyncExternalStore(subscribeTheme, () => document.documentElement.classList.contains('dark'), () => false)
}

interface BaseMapProps {
  /** Dónde arranca. Después, el mapa se mueve con el objeto que entrega onReady. */
  center: LatLng
  zoom?: number
  /** Entrega el mapa cuando está listo para moverlo (fitPoints, flyTo…). */
  onReady?: (map: WMap) => void
  /** Toque en el mapa (no en un pin). */
  onClick?: (point: LatLng) => void
  /** Botones de acercar y alejar (en móvil sobran: se pellizca). */
  zoomControl?: boolean
  /** Mapa pequeño dentro de una página que se desplaza: un dedo mueve la página, dos el mapa. */
  cooperative?: boolean
  className?: string
  children?: ReactNode
}

export function BaseMap({ center, zoom = 12, onReady, onClick, zoomControl, cooperative, className, children }: BaseMapProps) {
  const dark = useIsDark()
  return (
    <div className={cn('h-full w-full [&_.maplibregl-ctrl-attrib]:text-2xs!', className)}>
      <MapGL
        initialViewState={{ longitude: center.lng, latitude: center.lat, zoom }}
        mapStyle={dark ? STYLES.dark : STYLES.light}
        onLoad={e => onReady?.(e.target)}
        onClick={onClick ? (e: MapLayerMouseEvent) => onClick({ lat: e.lngLat.lat, lng: e.lngLat.lng }) : undefined}
        // Girar e inclinar el mapa con dos dedos desorienta más que ayuda aquí.
        cooperativeGestures={cooperative}
        dragRotate={false}
        pitchWithRotate={false}
        touchPitch={false}
        attributionControl={{ compact: true }}
        style={{ width: '100%', height: '100%' }}
      >
        {zoomControl && <NavigationControl position="bottom-right" showCompass={false} />}
        {children}
      </MapGL>
    </div>
  )
}

interface MapMarkerProps extends LatLng {
  /** Qué punto del contenido cae sobre la coordenada. */
  anchor?: 'center' | 'bottom' | 'left'
  /** Orden de apilado entre pines. */
  z?: number
  onClick?: () => void
  children: ReactNode
}

/** Un pin: cualquier contenido nuestro colocado en una coordenada. */
export function MapMarker({ lat, lng, anchor = 'center', z, onClick, children }: MapMarkerProps) {
  return (
    <Marker
      latitude={lat} longitude={lng} anchor={anchor}
      style={z != null ? { zIndex: z } : undefined}
      onClick={onClick ? e => { e.originalEvent.stopPropagation(); onClick() } : undefined}
    >
      {children}
    </Marker>
  )
}
