import { useId, useState } from 'react'
import { Check, ExternalLink, Map as Mapa, MessageSquare, RotateCcw, Users, X, type LucideIcon } from 'lucide-react'
import { Badge, Button, Segmented, Textarea } from '@/design'
import { cn } from '@/lib/utils'
import { elegida, QUITAR, type Eleccion, type Opcion } from '../../../../supabase/functions/_shared/propuesta'
import { sin, useEligiendo } from './contexto'
import { poner, sitioDe } from './elecciones'
import { Galeria } from './Foto'
import { diferencia, euros } from './formato'
import { useFoto, type Sitio } from './fotos'
import { idPin } from './vistas'

/** Lo que se le pide a Claude sobre una cosa concreta. «abierta» deja el sitio a la vista; si no, se abre al tocarlo. */
export function Nota({ id, de, rotulo, abierta: fija, ejemplo, children }: { id: string; de: string; rotulo?: string; abierta?: boolean; ejemplo?: string; children?: React.ReactNode }) {
  const { m, marcar, cerrada } = useEligiendo()
  const [tocada, setTocada] = useState(false), campo = useId()
  const valor = m.notas[id] ?? '', ver = fija || tocada || !!valor
  if (cerrada && !valor) return null
  const texto = (
    <Textarea
      id={campo} rows={2} maxLength={1000} disabled={cerrada} autoFocus={tocada && !valor && !fija} aria-label={fija ? undefined : `Qué cambiar de ${de}`} placeholder={ejemplo ?? 'Escríbelo como te salga'}
      value={valor} onChange={e => { const t = e.target.value; setTocada(true); marcar(x => ({ notas: t ? { ...x.notas, [id]: t } : sin(x.notas, id) })) }}
    />
  )
  if (fija) {
    return (
      <div className="mt-6 rounded-2xl bg-primary-soft/60 p-4">
        <label htmlFor={campo} className="mb-2 flex items-center gap-2 font-medium"><MessageSquare className="size-4.5 shrink-0 text-accent-foreground" aria-hidden="true" />{rotulo ?? '¿Cambiarías algo?'}<span className="sr-only"> Sobre {de}</span></label>
        {texto}
        {!cerrada && children && <div className="-mb-1 -ml-2 mt-2">{children}</div>}
      </div>
    )
  }
  return (
    <div className="mt-2">
      <div className="-ml-2 flex flex-wrap gap-1">
        {!ver && <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setTocada(true)}><MessageSquare aria-hidden="true" />{rotulo ?? <>Pedir un cambio<span className="sr-only"> en {de}</span></>}</Button>}
        {!cerrada && children}
      </div>
      {ver && texto}
    </div>
  )
}

export function Gente({ o }: { o: Opcion }) {
  return (
    <>
      {o.en_vez_de && <Badge tone="success" icon={Users} className="h-auto max-w-full whitespace-normal py-0.5">Menos gente que en {o.en_vez_de}</Badge>}
      {o.gente && <p className="flex gap-1.5 text-sm text-muted-foreground"><Users className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span className="min-w-0"><span className="sr-only">Gente: </span>{o.gente}</span></p>}
    </>
  )
}

const accion = 'inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-accent-foreground hover:underline'
/** Su web y su sitio en el mapa: lo que haya de las dos cosas. */
export function Enlaces({ e, o, className }: { e: Eleccion; o: Opcion; className?: string }) {
  const abrir = useEligiendo().verMapa.opcion(idPin(e, o))
  if (!o.enlace && !abrir) return null
  return (
    <span className={cn('flex flex-wrap gap-x-5', className)}>
      {abrir && <button type="button" onClick={abrir} className={accion}><Mapa className="size-4" aria-hidden="true" />Ver<span className="sr-only"> {o.titulo}</span> en el mapa</button>}
      {o.enlace && <a href={o.enlace} target="_blank" rel="noreferrer" className={accion}><ExternalLink className="size-4" aria-hidden="true" />Ver<span className="sr-only"> {o.titulo}</span> en su web</a>}
    </span>
  )
}

export function BotonMapa({ vista, children, className }: { vista: string; children: React.ReactNode; className?: string }) {
  const abrir = useEligiendo().verMapa.vista(vista)
  return abrir && <Button variant="secondary" className={className} onClick={abrir}><Mapa aria-hidden="true" />{children}</Button>
}

export const Marca = ({ activa, className }: { activa: boolean; className?: string }) => (
  <span className={cn('grid size-8 place-items-center rounded-full border-2 transition-all', activa ? 'scale-100 border-primary bg-primary text-primary-foreground' : 'scale-90 border-white bg-black/25', className)} aria-hidden="true">{activa && <Check className="size-4.5" strokeWidth={3} />}</span>
)

/** Sin foto no se deja un hueco enorme: una franja, salvo al lado de otra tarjeta que sí la tenga. */
function Cabecera({ o, sitio, icono, media }: { o: Opcion; sitio: Sitio; icono: LucideIcon; media: boolean }) {
  const url = useFoto(o.fotos.length ? {} : sitio), hay = o.fotos.length > 0 || url !== null
  return <Galeria fotos={o.fotos} sitio={sitio} icono={icono} nombre={o.titulo} className={cn('w-full', hay ? media ? 'h-44' : 'h-52 sm:h-60' : media ? 'h-16 [&_svg]:opacity-0 sm:h-44 sm:[&_svg]:opacity-60' : 'h-16 [&_svg]:opacity-0')} />
}

/** Una tarjeta por opción. Sin tocar nada, vale la primera. */
export function Tarjetas({ e, nombre, hotelEn, icono, noches, billete }: {
  e: Eleccion; nombre: string; hotelEn?: string; icono: LucideIcon; noches?: number
  /** Vuelos y trenes: sin foto, como una tarjeta de embarque. */
  billete?: boolean
}) {
  const { m, marcar, cerrada, nuevas } = useEligiendo()
  const grupo = useId(), actual = elegida(e, m), base = e.opciones[0], varias = e.opciones.length > 1
  const precios = e.opciones.map(o => o.precio).filter((x): x is number => x !== null)
  // Con muchos hoteles hay que poder mirarlos por precio. Los que no lo traen, al final.
  const [orden, setOrden] = useState<'recomendados' | 'precio'>('recomendados')
  const ordenable = !billete && e.opciones.length > 3 && precios.length > 1
  const enOrden = ordenable && orden === 'precio' ? [...e.opciones].sort((a, b) => (a.precio ?? Infinity) - (b.precio ?? Infinity)) : e.opciones
  const cuesta = (n: number) => euros(noches ? n / noches : n)
  const barata = precios.length > 1 && precios.length === e.opciones.length ? Math.min(...precios) : null
  return (
    <>
    {ordenable && (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground"><span className="font-medium text-foreground">{e.opciones.length} opciones</span>, de {cuesta(Math.min(...precios))} a {cuesta(Math.max(...precios))}{noches ? ' la noche' : ''}</p>
        <Segmented size="sm" label="Ordenar" value={orden} onChange={setOrden} options={[{ value: 'recomendados', label: 'Recomendados' }, { value: 'precio', label: 'Más baratos' }]} />
      </div>
    )}
    <fieldset disabled={cerrada} className={cn('grid min-w-0 gap-4', !billete && varias && 'sm:grid-cols-2')}>
      <legend className="sr-only">Elige: {nombre}</legend>
      {enOrden.map((o, i) => {
        const activa = o === actual
        const Icono = icono
        return (
          <div key={o.id} className={cn(
            'relative flex min-w-0 flex-col overflow-hidden rounded-2xl border-2 bg-card shadow-card transition-all duration-300',
            activa ? 'border-primary shadow-raised' : 'border-transparent hover:-translate-y-0.5 hover:shadow-raised', !billete && varias && i === 0 && e.opciones.length % 2 === 1 && 'sm:col-span-2',
          )}>
            {!billete && <Cabecera o={o} sitio={sitioDe(o, hotelEn)} icono={icono} media={varias && !(i === 0 && e.opciones.length % 2 === 1)} />}
            <label className={cn('flex flex-1 flex-col p-4 has-focus-visible:outline-2 has-focus-visible:-outline-offset-4 has-focus-visible:outline-ring', varias && !cerrada && 'cursor-pointer', billete && 'sm:flex-row sm:items-center sm:gap-5 sm:p-5')}>
              {/* El label llega hasta la foto: tocarla también elige. */}
              {varias && <span className="absolute inset-0" aria-hidden="true" />}
              {varias && <input type="radio" name={grupo} checked={activa} onChange={() => marcar(poner(e, o.id))} className="sr-only" />}
              <span className={cn('pointer-events-none absolute left-3 top-3 z-10 flex flex-wrap gap-1.5', billete && 'static order-first mb-2 sm:hidden')}>
                {varias && o === base && <Badge tone="primary" solid>Recomendada</Badge>}
                {varias && o.precio !== null && o.precio === barata && <Badge tone="success" solid>La más barata</Badge>}
                {nuevas.has(idPin(e, o)) && <Badge tone="info" solid>Nueva</Badge>}
              </span>
              {varias && <Marca activa={activa} className={cn('absolute right-3 top-3 z-10', billete && !activa && 'border-border-strong bg-transparent')} />}
              {billete && <span className="mb-3 hidden size-14 shrink-0 place-items-center rounded-full bg-primary-soft text-accent-foreground sm:mb-0 sm:grid"><Icono className="size-6" aria-hidden="true" /></span>}
              <span className="block min-w-0 flex-1 space-y-1.5">
                {billete && (nuevas.has(idPin(e, o)) || (varias && (o === base || (o.precio !== null && o.precio === barata)))) && <span className="hidden gap-1.5 sm:flex">{varias && o === base && <Badge tone="primary">Recomendada</Badge>}{o.precio !== null && o.precio === barata && <Badge tone="success">La más barata</Badge>}{nuevas.has(idPin(e, o)) && <Badge tone="info">Nueva</Badge>}</span>}
                <span className={cn('block break-words font-serif text-xl font-medium leading-tight', billete && 'pr-10')}>{o.titulo}</span>
                {o.porque && <span className="block break-words text-[0.9375rem]">{o.porque}</span>}
                {o.detalle && <span className="block whitespace-pre-line break-words text-sm text-muted-foreground">{o.detalle}</span>}
                <span className="block space-y-1.5"><Gente o={o} /></span>
              </span>
              {o.precio !== null && (
                <span className={cn('mt-3 block tabular-nums', billete ? 'border-dashed border-border-strong sm:mt-6 sm:border-l-2 sm:pl-5 sm:text-right' : '')}>
                  <span className="block font-serif text-2xl font-medium">{euros(o.precio)}</span>
                  <span className="block text-sm text-muted-foreground">
                    {[noches ? `${euros(o.precio / noches)} la noche` : 'en total', varias && o !== (actual ?? base) && (actual ?? base).precio !== null && o.precio !== (actual ?? base).precio ? diferencia(o.precio - (actual ?? base).precio!) : ''].filter(Boolean).join(' · ')}
                  </span>
                </span>
              )}
            </label>
            <Enlaces e={e} o={o} className="relative z-10 border-t border-border px-4" />
          </div>
        )
      })}
    </fieldset>
    </>
  )
}

/** Tarjetas con su comentario y, si se puede, quitarlo del viaje. */
export function Elegir({ quitable, plegada, ejemplo, ...x }: Parameters<typeof Tarjetas>[0] & { quitable?: boolean; plegada?: boolean; ejemplo?: string }) {
  const { m, marcar, cerrada } = useEligiendo()
  const base = x.e.opciones[0]
  if (!elegida(x.e, m)) return <Quitado e={x.e} />
  return (
    <div className="min-w-0">
      <Tarjetas {...x} />
      <Nota id={x.e.id} de={x.nombre} abierta={!plegada} ejemplo={ejemplo}>
        {quitable && <Button variant="ghost" size="sm" disabled={cerrada} className="text-muted-foreground" onClick={() => marcar(poner(x.e, QUITAR))}><X aria-hidden="true" />{x.e.opciones.length > 1 ? 'Ninguna' : 'Quitar'}<span className="sr-only"> {base.titulo}</span></Button>}
      </Nota>
    </div>
  )
}

export function Quitado({ e }: { e: Eleccion }) {
  const { marcar, cerrada } = useEligiendo()
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border-strong px-4 py-3">
      <p className="min-w-0 text-muted-foreground"><span className="sr-only">Quitado: </span><s>{e.opciones[0].titulo}</s></p>
      <Button variant="outline" size="sm" disabled={cerrada} onClick={() => marcar(poner(e, e.opciones[0].id))}><RotateCcw aria-hidden="true" />Recuperar</Button>
    </div>
  )
}
