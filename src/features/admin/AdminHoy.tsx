import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Link } from 'react-router-dom'
import { CalendarDays, ChevronRight, CircleCheck, Clock, Compass, Video } from 'lucide-react'
import { Button, Card, Empty, Notice, Page, Section, Skeleton, Stack } from '@/design'
import { useAllRequests, useCalls, useSignals, useTimeTotals } from '@/lib/queries/admin'
import { cn, formatDate } from '@/lib/utils'
import type { AdminRequestRow } from '@/types/database'
import { textoDestino } from '../../../supabase/functions/_shared/tripRequest'
import { dinero, tarea, type Tarea } from './hoy'
import { proximas } from './llamada'
import { euros } from './propuesta/formato'
import { FotoSitio } from './propuesta/Foto'
import { fotoDestino } from './solicitudes'
import { mediaHora } from './tiempo'

type Fila = { s: AdminRequestRow; t: Tarea }

export function AdminHoyPage() {
  const { data, isPending, isError, refetch } = useAllRequests()
  const senales = useSignals()
  const ahora = new Date()
  const falla = isError || senales.isError
  const filas = (data?.filas ?? []).flatMap((s): Fila[] => { const t = tarea(s, senales.data?.get(s.id), ahora); return t ? [{ s, t }] : [] })
    .sort((a, b) => a.t.orden - b.t.orden || a.s.created_at.localeCompare(b.s.created_at))
  const mias = filas.filter(f => f.t.mia), esperas = filas.filter(f => !f.t.mia)
  const hoy = format(ahora, "EEEE, d 'de' MMMM", { locale: es })

  return (
    <Page title="Hoy" subtitle={hoy[0].toUpperCase() + hoy.slice(1)} width="wide" actions={<Button asChild variant="outline"><Link to="/admin/solicitudes/calendario"><CalendarDays aria-hidden="true" />Calendario</Link></Button>}>
      {isPending || senales.isPending ? (
        <div className="space-y-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
      ) : falla ? (
        // Un fallo no puede parecer «no te toca nada».
        <Notice tone="danger" title="No se ha podido cargar lo que te toca" action={<Button variant="outline" size="sm" onClick={() => { refetch(); senales.refetch() }}>Reintentar</Button>} />
      ) : !data?.filas.length ? (
        <Empty icon={Compass} title="Todavía no hay solicitudes" description="Cuando alguien pida un viaje, verás aquí qué te toca hacer.">
          <Button asChild variant="outline"><Link to="/solicitar">Ver el formulario</Link></Button>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Stack>
            <Llamadas filas={data.filas} ahora={ahora} />
            <Section title="Te toca">
              {mias.length ? <Lista filas={mias} /> : (
                <Card className="flex items-center gap-4">
                  <CircleCheck className="size-8 shrink-0 text-success" aria-hidden="true" />
                  <p><span className="block font-medium">No tienes nada pendiente</span><span className="text-sm text-muted-foreground">{esperas.length ? 'Lo que hay en marcha no depende de ti ahora mismo.' : 'Todo está entregado y cobrado.'}</span></p>
                </Card>
              )}
            </Section>
            {esperas.length > 0 && <Section title="A la espera"><Lista filas={esperas} /></Section>}
          </Stack>
          <Dinero filas={data.filas} faltan={data.total > data.filas.length} ahora={ahora} />
        </div>
      )}
    </Page>
  )
}

const Lista = ({ filas }: { filas: Fila[] }) => (
  <Card asChild pad="none" className="overflow-hidden">
    <ul className="divide-y divide-border">
      {filas.map(({ s, t }) => (
        <li key={s.id}>
          <Link to={t.a} className="group flex items-center gap-4 p-3 transition-colors hover:bg-secondary/60 sm:p-4">
            <FotoSitio sitio={fotoDestino(s.answers)} icono={Compass} className={cn('size-16 shrink-0 rounded-xl', !t.mia && 'opacity-80')} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm text-muted-foreground">{s.nombre} · {textoDestino(s.answers)}</span>
              <span className={cn('mt-0.5 block leading-snug', t.mia ? 'font-serif text-xl font-medium' : 'font-medium')}>{t.texto}</span>
              {t.prisa && <span className="mt-1 flex gap-1.5 text-sm font-medium text-destructive"><Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{t.prisa}</span>}
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  </Card>
)

/** Las videollamadas que vienen. Si no hay, no ocupa sitio. */
function Llamadas({ filas, ahora }: { filas: AdminRequestRow[]; ahora: Date }) {
  const { data, isError, refetch } = useCalls()
  if (isError) return <Notice tone="danger" title="No se han podido cargar las videollamadas" action={<Button variant="outline" size="sm" onClick={() => refetch()}>Reintentar</Button>} />
  const xs = proximas(data ?? [], ahora).flatMap(l => { const s = filas.find(f => f.id === l.request_id && f.status !== 'descartada'); return s ? [{ l, s }] : [] })
  if (!xs.length) return null
  return (
    <Section title={xs.length === 1 ? 'Videollamada' : 'Videollamadas'}>
      <Card asChild pad="none">
        <ul className="divide-y divide-border">
          {xs.map(({ l, s }) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4">
              <Link to={`/admin/solicitudes/${s.id}`} className="min-w-0 flex-1 basis-48 hover:underline">
                <span className="block font-serif text-xl font-medium leading-snug first-letter:uppercase">{formatDate(l.cuando, "EEEE d 'de' MMMM, HH:mm")}</span>
                <span className="block truncate text-sm text-muted-foreground">{s.nombre} · {textoDestino(s.answers)}</span>
              </Link>
              <Button asChild variant="outline" size="sm"><a href={l.enlace} target="_blank" rel="noreferrer"><Video aria-hidden="true" />Entrar<span className="sr-only"> en la videollamada con {s.nombre}</span></a></Button>
            </li>
          ))}
        </ul>
      </Card>
    </Section>
  )
}

function Dinero({ filas, faltan, ahora }: { filas: AdminRequestRow[]; faltan: boolean; ahora: Date }) {
  const d = dinero(filas, ahora), { data: tiempos } = useTimeTotals(), h = tiempos && mediaHora(filas, tiempos)
  return (
    <Section title="El dinero">
      <Card>
        <p className="text-sm text-muted-foreground">Cobrado en {format(ahora, 'MMMM', { locale: es })}</p>
        <p className="font-serif text-5xl font-medium tabular-nums tracking-tight">{euros(d.cobrado)}</p>
        <dl className="mt-5 space-y-2 border-t border-border pt-4 text-[0.9375rem] tabular-nums">
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Pendiente de cobrar</dt><dd className="font-medium">{euros(d.pendiente)}</dd></div>
          {d.medio !== null && <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Precio medio, {d.viajes} {d.viajes === 1 ? 'viaje' : 'viajes'}</dt><dd className="font-medium">{euros(d.medio)}</dd></div>}
          {h && <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Sale la hora, {h.viajes} {h.viajes === 1 ? 'entregado' : 'entregados'}</dt><dd className="font-medium">{euros(h.hora)}</dd></div>}
        </dl>
        <p className="mt-4 text-xs text-muted-foreground">Sale de lo que apuntas en cada ficha. No cuenta devoluciones{faltan ? ' y solo mira las 200 últimas solicitudes' : ''}.</p>
      </Card>
    </Section>
  )
}
