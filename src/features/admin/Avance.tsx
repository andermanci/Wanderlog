import { useEffect, useState } from 'react'
import { BedDouble, BookOpen, CalendarDays, Check, ClipboardCheck, Compass, ExternalLink, Euro, Footprints, Headphones, Hourglass, ListChecks, Map as Mapa, Plane, Search, Sparkles, Ticket, Users, Utensils, type LucideIcon } from 'lucide-react'
import { Button, Card, Notice, Section } from '@/design'
import { useProgress, useProposal } from '@/lib/queries/admin'
import { cn, formatDate } from '@/lib/utils'
import type { AdminRequest } from '@/types/database'
import { avance, CALLADO_MIN, type Apunte } from '../../../supabase/functions/_shared/avance'
import { limpiarPropuesta } from '../../../supabase/functions/_shared/propuesta'
import { cuentas } from '../../../supabase/functions/_shared/tripRequest'
import { FotoSitio } from './propuesta/Foto'

const ICONO: Record<string, LucideIcon> = {
  entender: Users, investigar: Search, ruta: Mapa, precios: Euro, dias: CalendarDays, revisar: ClipboardCheck, lista: Check,
  crear: Plane, plan: CalendarDays, comer: Utensils, trayectos: Footprints, reservas: Ticket, audioguias: Headphones, repaso: ClipboardCheck, entregable: Check,
}
const POCOS = 5
const web = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } }
const min = (desde: string, ahora: number) => Math.max(0, Math.floor((ahora - Date.parse(desde)) / 60_000))
const rato = (m: number) => m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.floor(m / 1440)} ${m < 2880 ? 'día' : 'días'}`
const hace = (m: number) => m < 1 ? 'ahora mismo' : `hace ${rato(m)}`

/** Lo que va haciendo Claude con la solicitud, en directo. */
export function Avance({ s }: { s: AdminRequest }) {
  const { data } = useProgress(s.id, true), { data: f } = useProposal(s.id)
  const [ahora, setAhora] = useState(() => Date.now()), [todo, setTodo] = useState(false), [abierto, setAbierto] = useState(false)
  useEffect(() => { const t = window.setInterval(() => setAhora(Date.now()), 15_000); return () => clearInterval(t) }, [])
  const a = avance(data ?? [])
  if (!a) return null

  const que = a.tarea === 'propuesta' ? 'la propuesta' : 'el viaje', duro = min(a.apuntes[0].created_at, Date.parse(a.ultimo.created_at))
  if (a.terminado && !abierto) {
    return (
      <Card className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-accent-foreground"><Sparkles className="size-5" aria-hidden="true" /></span>
        <p className="min-w-0 flex-1 basis-48"><span className="font-medium">Claude terminó {que}</span><span className="block text-sm text-muted-foreground">{formatDate(a.ultimo.created_at, "d 'de' MMMM, HH:mm")}{duro > 0 && `, en ${rato(duro)}`}</span></p>
        <Button variant="outline" size="sm" onClick={() => setAbierto(true)}>Ver cómo lo hizo</Button>
      </Card>
    )
  }

  const callado = min(a.ultimo.created_at, ahora), parado = !a.terminado && callado >= CALLADO_MIN
  const paso = a.fases.findIndex(x => x.estado === 'ahora'), hechas = a.fases.filter(x => x.estado === 'hecha').length
  const Icono = ICONO[a.ultimo.fase] ?? Sparkles, foto = a.apuntes.findLast(x => x.place_id)
  // El borrador solo cuenta en la primera propuesta: las siguientes parten de la anterior, ya llena.
  const p = a.tarea === 'propuesta' && f?.version === 1 && !f.lista_at ? limpiarPropuesta(f.content) : null
  const dias = p ? (p.rutas[0]?.noches.reduce((n, x) => n + x.noches, 0) ?? -1) + 1 || cuentas(s.answers).dias : 0
  const datos: [LucideIcon, string][] = [
    [BookOpen, plural(new Set(a.apuntes.flatMap(x => x.enlace ? [x.enlace] : [])).size, 'página consultada', 'páginas consultadas')],
    [Mapa, plural(p?.rutas.length ?? 0, 'ruta', 'rutas')],
    [BedDouble, plural(p?.bases.reduce((n, b) => n + b.opciones.length, 0) ?? 0, 'alojamiento', 'alojamientos')],
    [CalendarDays, p?.dias.length ? `${p.dias.length} de ${Math.max(dias, p.dias.length)} días` : ''],
  ]
  const lista = [...a.apuntes].reverse(), faltan = a.fases.filter(x => x.estado === 'falta')

  return (
    <Section title={a.terminado ? `Cómo hizo ${que}` : 'En directo'}>
      <Card className="overflow-hidden p-0">
        <div className="relative isolate overflow-hidden bg-primary-soft p-5 md:p-7">
          {foto && <><FotoSitio key={foto.place_id} sitio={{ place_id: foto.place_id }} icono={Compass} className="absolute inset-0 -z-10 size-full animate-overlay-in" /><span className="absolute inset-0 -z-10 bg-linear-to-t from-black/90 via-black/70 to-black/45" /></>}
          <div className={cn(foto && 'text-white')}>
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-medium">
              <span className="relative flex size-2.5" aria-hidden="true">
                {!parado && !a.terminado && <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-70 motion-reduce:hidden" />}
                <span className={cn('relative inline-flex size-2.5 rounded-full', parado ? 'bg-warning' : 'bg-primary')} />
              </span>
              {a.terminado ? 'Terminado' : parado ? `Sin noticias desde hace ${rato(callado)}` : `Claude está con ${que}`}
              <span className={cn('font-normal', foto ? 'text-white/80' : 'text-muted-foreground')}>{a.terminado ? `tardó ${rato(duro)}` : `empezó ${hace(min(a.apuntes[0].created_at, ahora))}`}</span>
            </p>
            <div key={a.ultimo.id} className="mt-7 animate-rise motion-reduce:animate-none md:mt-10" aria-live="polite">
              <h3 className="flex items-center gap-3 font-serif text-3xl font-medium leading-tight tracking-tight"><Icono className="size-7 shrink-0" aria-hidden="true" />{a.fases[paso]?.titulo ?? 'Listo'}</h3>
              <p className="mt-2.5 max-w-prose break-words text-[1.0625rem] leading-relaxed">{a.ultimo.texto}</p>
              <p className={cn('mt-2 text-sm', foto ? 'text-white/80' : 'text-muted-foreground')}>{hace(callado)}{a.ultimo.enlace && <> · <Enlace u={a.ultimo.enlace} /></>}</p>
            </div>
          </div>
        </div>

        <div className="space-y-7 p-5 md:p-7">
          <div>
            <p className="mb-3 text-sm text-muted-foreground">{a.terminado ? `${a.fases.length} pasos hechos` : `Paso ${paso + 1} de ${a.fases.length}`}</p>
            <div className="mb-4 flex gap-1.5" aria-hidden="true">
              {a.fases.map(x => <span key={x.id} className={cn('h-1.5 flex-1 rounded-full', x.estado === 'hecha' ? 'bg-primary' : x.estado === 'ahora' ? 'animate-pulse bg-primary/60 motion-reduce:animate-none' : 'bg-border')} />)}
            </div>
            <ol className="grid gap-x-5 gap-y-2.5 sm:grid-cols-2">
              {a.fases.map(x => {
                const I = x.estado === 'hecha' ? Check : ICONO[x.id]
                return (
                  <li key={x.id} aria-current={x.estado === 'ahora' ? 'step' : undefined} className={cn('flex items-center gap-3', x.estado === 'falta' && 'text-muted-foreground', x.estado === 'ahora' && 'font-medium')}>
                    <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', x.estado === 'hecha' ? 'bg-primary text-primary-foreground' : x.estado === 'ahora' ? 'bg-primary-soft text-accent-foreground ring-2 ring-primary' : 'bg-secondary')}><I className="size-4" aria-hidden="true" /></span>
                    {x.titulo}{x.estado === 'hecha' && <span className="sr-only"> (hecho)</span>}
                  </li>
                )
              })}
            </ol>
          </div>

          {!a.terminado && hechas < a.fases.length && (
            <div className="flex gap-3.5 rounded-2xl bg-sunken p-4">
              <ListChecks className="mt-0.5 size-5 shrink-0 text-accent-foreground" aria-hidden="true" />
              <p className="min-w-0 break-words"><span className="font-medium">Le queda: </span>{a.queda ?? (faltan.length ? `${faltan.map(x => x.titulo.toLowerCase()).join(', ')}.` : 'rematar este último paso.')}</p>
            </div>
          )}
          {parado && <Notice tone="warning" icon={Hourglass} title="Puede que se haya parado">Mira su chat. Si está quieto, escríbele «sigue»: lo que ya ha guardado no se pierde.</Notice>}

          {datos.some(([, t]) => t) && (
            <ul className="flex flex-wrap gap-2">{datos.filter(([, t]) => t).map(([I, t]) => <li key={t} className="flex items-center gap-2 rounded-full bg-secondary px-3.5 py-1.5 text-sm tabular-nums"><I className="size-4 text-accent-foreground" aria-hidden="true" />{t}</li>)}</ul>
          )}

          <div>
            <h4 className="title-card mb-4">Lo que ha ido haciendo</h4>
            <ol className="space-y-5">{(todo ? lista : lista.slice(0, POCOS)).map(x => <Fila key={x.id} x={x} />)}</ol>
            <div className="-ml-3 mt-4 flex flex-wrap">
              {lista.length > POCOS && <Button variant="ghost" size="sm" onClick={() => setTodo(!todo)}>{todo ? 'Ver solo lo último' : `Ver todo (${lista.length})`}</Button>}
              {a.terminado && <Button variant="ghost" size="sm" onClick={() => setAbierto(false)}>Cerrar</Button>}
            </div>
          </div>
        </div>
      </Card>
    </Section>
  )
}

const plural = (n: number, uno: string, varios: string) => n ? `${n} ${n === 1 ? uno : varios}` : ''
const Enlace = ({ u }: { u: string }) => <a href={u} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1 align-bottom underline underline-offset-2"><span className="truncate">{web(u)}</span><ExternalLink className="size-3.5 shrink-0" aria-hidden="true" /></a>

function Fila({ x }: { x: Apunte }) {
  const I = ICONO[x.fase] ?? Sparkles
  return (
    <li className="flex animate-rise gap-3.5 motion-reduce:animate-none">
      {x.place_id
        ? <FotoSitio sitio={{ place_id: x.place_id }} icono={I} className="size-14 shrink-0 rounded-xl" />
        : <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-secondary text-accent-foreground"><I className="size-5" aria-hidden="true" /></span>}
      <div className="min-w-0">
        <p className="break-words leading-relaxed">{x.texto}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{formatDate(x.created_at, 'HH:mm')}{x.enlace && <> · <Enlace u={x.enlace} /></>}</p>
      </div>
    </li>
  )
}
