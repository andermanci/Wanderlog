import { useEffect, useState } from 'react'
import { BaseMap, fitPoints, MapMarker, RouteLine, useToneHex, type WMap } from '@/features/maps'
import { BedDouble } from 'lucide-react'
import type { Punto } from '../../../../supabase/functions/_shared/ruta'

/** El recorrido de un día: las paradas numeradas en su orden y dónde se duerme. */
export function MapaDia({ paradas, cama, className }: { paradas: { n: number; titulo: string; punto: Punto }[]; cama: Punto | null; className?: string }) {
  const [mapa, setMapa] = useState<WMap | null>(null)
  const color = useToneHex('primary')
  const puntos = [...(cama ? [cama] : []), ...paradas.map(p => p.punto)]
  const clave = JSON.stringify(puntos)
  useEffect(() => {
    if (!mapa?.getContainer().isConnected) return
    // Dentro de una ventana que se abre con animación, el mapa nace con otro tamaño.
    mapa.resize()
    fitPoints(mapa, JSON.parse(clave) as Punto[], 48)
  }, [mapa, clave])
  if (!puntos.length) return <p className="p-5 text-sm text-muted-foreground">Este día no tiene sitios con ubicación.</p>
  return (
    <BaseMap center={puntos[0]} zoom={12} onReady={setMapa} zoomControl cooperative className={className}>
      <RouteLine id="dia" points={puntos} color={color} width={3} dashed />
      {cama && <MapMarker {...cama}><span className="grid size-7 place-items-center rounded-full border-2 border-white bg-foreground text-background shadow-card"><BedDouble className="size-4" aria-label="Alojamiento" /></span></MapMarker>}
      {paradas.map(p => (
        <MapMarker key={p.n} {...p.punto} z={2}>
          <span title={p.titulo} className="grid size-7 place-items-center rounded-full border-2 border-white bg-primary text-xs font-bold text-primary-foreground shadow-card">{p.n}</span>
        </MapMarker>
      ))}
    </BaseMap>
  )
}
