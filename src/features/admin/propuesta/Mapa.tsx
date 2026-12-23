import { useEffect, useRef, useState } from 'react'
import { BedDouble, Check, ExternalLink, MapPinOff, X } from 'lucide-react'
import { Button, Chip, IconButton } from '@/design'
import { BaseMap, fitPoints, goTo, MapMarker, RouteLine, useToneHex, type WMap } from '@/features/maps'
import { cn } from '@/lib/utils'
import { useEligiendo } from './contexto'
import { ICONO, poner, sitioDe } from './elecciones'
import { FotoSitio, Galeria } from './Foto'
import { euros } from './formato'
import type { Pin, Vista } from './vistas'

const enOsm = (x: Pin) => `https://www.openstreetmap.org/?mlat=${x.lat}&mlon=${x.lng}#map=${x.id.startsWith('ciudad|') ? 12 : 17}/${x.lat}/${x.lng}`

function Marca({ x, activo }: { x: Pin; activo: boolean }) {
  const punto = !x.rotulo && !x.hotel
  return (
    <button
      type="button" aria-label={`${x.titulo}${x.va ? '' : ', alternativa'}`} aria-pressed={activo}
      className={cn('grid min-h-9 min-w-9 place-items-center rounded-full outline-none transition-transform focus-visible:ring-2 focus-visible:ring-ring', activo && 'scale-115')}
    >
      <span className={cn(
        'flex items-center justify-center gap-1 rounded-full border-2 border-white text-xs font-bold tabular-nums shadow-raised', punto ? 'size-4' : 'h-8 min-w-8 px-2',
        activo ? 'bg-foreground text-background' : x.va ? 'bg-primary text-primary-foreground' : punto ? 'bg-neutral-500' : 'bg-card text-foreground',
      )}>
        {x.hotel && <BedDouble className="size-4" aria-hidden="true" />}{x.rotulo}
      </span>
    </button>
  )
}

/** El mapa de la propuesta: el viaje entero, los hoteles de una ciudad o las paradas de un día. */
export default function Mapa({ vistas, vista, foco, cambiar }: { vistas: Vista[]; vista: string; foco?: string; cambiar: (v: string) => void }) {
  const { marcar, cerrada, pais } = useEligiendo()
  const v = vistas.find(x => x.id === vista) ?? vistas[0]
  const [map, setMap] = useState<WMap | null>(null), [sel, setSel] = useState<string | null>(foco ?? null)
  const color = useToneHex('primary'), chips = useRef<HTMLDivElement>(null)
  const x = v.pines.find(y => y.id === sel)
  // Al elegir otro hotel cambian los pines, no la vista: el mapa no se mueve.
  const pines = useRef(v.pines)
  useEffect(() => { pines.current = v.pines })
  useEffect(() => {
    chips.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    if (!map) return
    const y = pines.current.find(q => q.id === foco)
    if (y) goTo(map, y)
    else fitPoints(map, pines.current, 56)
  }, [map, v.id, foco])

  const elegible = x?.e && x.o && !cerrada && x.e.opciones.length > 1
  return (
    <div className="flex h-full flex-col">
      <div ref={chips} role="group" aria-label="Qué ver en el mapa" className="flex shrink-0 gap-2 overflow-x-auto px-5 pb-3 md:px-7">
        {vistas.map(y => <Chip key={y.id} selected={y === v} onClick={() => { setSel(null); cambiar(y.id) }}>{y.nombre}</Chip>)}
      </div>
      <div className="relative min-h-0 flex-1">
        <BaseMap center={v.pines[0]} zoom={11} zoomControl onReady={setMap} onClick={() => setSel(null)}>
          {v.linea.length > 1 && <RouteLine id="propuesta" points={v.linea} color={color} width={3} dashed casing />}
          {v.pines.map(y => (
            <MapMarker key={y.id} lat={y.lat} lng={y.lng} z={y.id === sel ? 20 : y.va ? y.rotulo || y.hotel ? 10 : 4 : 6} onClick={() => setSel(y.id)}>
              <Marca x={y} activo={y.id === sel} />
            </MapMarker>
          ))}
        </BaseMap>
        {x && (
          <div className="absolute inset-x-3 top-3 z-30 flex animate-rise gap-3 rounded-2xl bg-card p-3 shadow-float md:right-auto md:w-96" aria-live="polite">
            {x.o
              ? <Galeria key={x.id} fotos={x.o.fotos.slice(0, 1)} sitio={sitioDe(x.o, x.ciudad && `${x.ciudad}, ${pais}`)} icono={x.hotel ? ICONO.hotel : undefined} nombre={x.titulo} className="size-20 shrink-0 rounded-xl" />
              : <FotoSitio sitio={{ busca: `${x.titulo}, ${pais}`, cerca: x, radio: 80 }} className="size-20 shrink-0 rounded-xl" />}
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 break-words pr-8 font-medium leading-snug">{x.titulo}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">{x.nota}{x.o && x.o.precio !== null && <> · <span className="whitespace-nowrap">{euros(x.o.precio)}</span></>}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3">
                {elegible && (x.va
                  ? <span className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-success"><Check className="size-4" aria-hidden="true" />Elegido</span>
                  : <Button size="sm" variant="primary" onClick={() => marcar(poner(x.e!, x.o!.id))}>Elegir este</Button>)}
                <a href={enOsm(x)} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-accent-foreground hover:underline"><ExternalLink className="size-4" aria-hidden="true" />OpenStreetMap</a>
              </div>
            </div>
            <IconButton label="Cerrar la ficha" size="sm" className="absolute right-1.5 top-1.5" onClick={() => setSel(null)}><X /></IconButton>
          </div>
        )}
      </div>
      <div className="shrink-0 space-y-1 px-5 pt-3 text-sm text-muted-foreground md:px-7">
        <p>{v.id === 'viaje' ? 'La línea une las paradas en orden, no es el camino real.' : v.linea.length ? 'La línea marca el orden del día, no las calles.' + (v.pines.some(y => !y.va) ? ' En gris, las alternativas.' : '') : 'Toca un precio para ver el alojamiento.'}</p>
        {v.sin.length > 0 && <p className="flex max-h-16 gap-1.5 overflow-y-auto"><MapPinOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span><span className="font-medium">Sin ubicación exacta:</span> {v.sin.join(', ')}.</span></p>}
      </div>
    </div>
  )
}
