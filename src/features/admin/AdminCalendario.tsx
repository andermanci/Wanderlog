import { addMonths, format, parseISO } from 'date-fns'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Compass, Layers } from 'lucide-react'
import { Badge, Button, Card, IconButton, Notice, Page, Section, Segmented, Skeleton, Stack, type Tone } from '@/design'
import { useAllRequests, useSignals } from '@/lib/queries/admin'
import { cn, formatDate } from '@/lib/utils'
import type { AdminRequestRow } from '@/types/database'
import { nombreMes, textoDestino } from '../../../supabase/functions/_shared/tripRequest'
import { coinciden, cuando, finDeMes, repartir, semanas, tocan, type Viaje } from './calendario'
import { FotoSitio } from './propuesta/Foto'
import { tramo } from './propuesta/formato'
import { fotoDestino } from './solicitudes'

const ESTADO: Record<Viaje['estado'], { label: string; tone: Tone; barra: string }> = {
  sin_confirmar: { label: 'Sin confirmar', tone: 'neutral', barra: 'border border-dashed border-foreground/50 bg-card text-foreground' },
  en_marcha: { label: 'Confirmado', tone: 'primary', barra: 'bg-tone text-background' },
  entregado: { label: 'Entregado', tone: 'success', barra: 'bg-tone text-background' },
}
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
const plural = (n: number) => `${n} ${n === 1 ? 'viaje' : 'viajes'}`

/** Lista o calendario: son dos vistas de las mismas solicitudes. */
export function VistaSolicitudes({ vista }: { vista: 'lista' | 'calendario' | 'captacion' }) {
  const ir = useNavigate()
  return (
    <Segmented
      label="Cómo ver las solicitudes"
      value={vista}
      onChange={v => ir(v === 'lista' ? '/admin/solicitudes' : `/admin/solicitudes/${v}`)}
      options={[{ value: 'lista', label: 'Lista' }, { value: 'calendario', label: 'Calendario' }, { value: 'captacion', label: 'Captación' }]}
    />
  )
}

/** Quién sale, quién está de viaje y quién vuelve, mes a mes. */
export function AdminCalendarioPage() {
  const { data, isPending, isError, refetch } = useAllRequests()
  const senales = useSignals()
  const [params, setParams] = useSearchParams()
  const hoy = format(new Date(), 'yyyy-MM-dd'), pedido = params.get('mes') ?? ''
  // El mes va en la dirección: al volver de una ficha se sigue donde se estaba.
  const mes = /^20\d{2}-(0[1-9]|1[0-2])$/.test(pedido) ? pedido : hoy.slice(0, 7)
  const irA = (m: string) => setParams(m === hoy.slice(0, 7) ? {} : { mes: m }, { replace: true })
  const mover = (n: number) => irA(format(addMonths(parseISO(`${mes}-01`), n), 'yyyy-MM'))

  const { viajes, sinDia } = repartir(data?.filas ?? [], senales.data)
  const delMes = tocan(viajes, `${mes}-01`, finDeMes(mes)), sueltos = sinDia.filter(s => s.answers.mes === mes)
  const pico = coinciden(mes, viajes), proximo = viajes.find(v => v.desde > finDeMes(mes) && v.desde >= hoy)
  const dudosos = pico?.viajes.filter(v => v.estado === 'sin_confirmar').length ?? 0

  return (
    <Page title="Calendario" subtitle="Quién sale, quién está de viaje y quién vuelve." width="wide" actions={<VistaSolicitudes vista="calendario" />}>
      {isPending || senales.isPending ? <Skeleton className="h-96 rounded-2xl" /> : isError || senales.isError ? (
        // Un mes en blanco por un fallo parecería un mes libre.
        <Notice tone="danger" title="No se ha podido cargar el calendario" action={<Button variant="outline" size="sm" onClick={() => { refetch(); senales.refetch() }}>Reintentar</Button>} />
      ) : (
        <Stack>
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="title-hero first-letter:uppercase" aria-live="polite">{nombreMes(mes)}</h2>
              <div className="flex items-center gap-1">
                <IconButton label="Mes anterior" variant="secondary" onClick={() => mover(-1)}><ChevronLeft /></IconButton>
                <IconButton label="Mes siguiente" variant="secondary" onClick={() => mover(1)}><ChevronRight /></IconButton>
                {mes !== hoy.slice(0, 7) && <Button variant="ghost" onClick={() => irA(hoy.slice(0, 7))}>Hoy</Button>}
              </div>
            </div>
            {pico && (
              <Notice tone="warning" icon={Layers} className="mb-4" title={`${plural(pico.viajes.length)} a la vez ${pico.desde === pico.hasta ? `el ${formatDate(pico.desde, "d 'de' MMMM")}` : `del ${formatDate(pico.desde, 'd')} al ${formatDate(pico.hasta, "d 'de' MMMM")}`}`}>
                {pico.viajes.map(v => v.s.nombre).join(', ')}.{dudosos > 0 && ` ${dudosos === 1 ? 'Uno está' : `${dudosos} están`} sin confirmar.`}
              </Notice>
            )}
            <Mes mes={mes} hoy={hoy} viajes={viajes} />
            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-muted-foreground" aria-label="Qué significa cada color">
              {Object.values(ESTADO).map(e => <li key={e.label} className="flex items-center gap-2"><span data-tone={e.tone} className={cn('h-3 w-6 rounded-full', e.barra)} aria-hidden="true" />{e.label}</li>)}
            </ul>
          </div>

          <Section title={delMes.length ? `${plural(delMes.length)} en ${nombreMes(mes)}` : `Nadie viaja en ${nombreMes(mes)}`}>
            {delMes.length > 0 && <Lista>{delMes.map(v => <Fila key={v.s.id} s={v.s} fechas={tramo(v.desde, v.hasta)} nota={cuando(v, hoy)} estado={v.estado} />)}</Lista>}
            {!delMes.length && proximo && <Button variant="outline" onClick={() => irA(proximo.desde.slice(0, 7))}>Ir a la próxima salida, el {formatDate(proximo.desde, "d 'de' MMMM")}</Button>}
          </Section>

          {sueltos.length > 0 && (
            <Section title="Sin día fijo" description="Pidieron este mes con fechas flexibles. Saldrán arriba cuando enlaces su viaje.">
              <Lista>{sueltos.map(s => <Fila key={s.id} s={s} fechas={`${s.answers.noches} ${s.answers.noches === 1 ? 'noche' : 'noches'} en ${nombreMes(mes)}`} />)}</Lista>
            </Section>
          )}
          {data.total > data.filas.length && <p className="text-xs text-muted-foreground">Solo salen las {data.filas.length} últimas solicitudes.</p>}
        </Stack>
      )}
    </Page>
  )
}

function Mes({ mes, hoy, viajes }: { mes: string; hoy: string; viajes: Viaje[] }) {
  return (
    <Card pad="none" className="overflow-hidden">
      <div className="grid grid-cols-7 border-b border-border text-center text-xs font-medium text-muted-foreground" aria-hidden="true">
        {DIAS.map(d => <span key={d} className="py-2 first-letter:uppercase"><span className="md:hidden">{d === 'miércoles' ? 'X' : d[0].toUpperCase()}</span><span className="hidden md:inline">{d.slice(0, 3)}</span></span>)}
      </div>
      {semanas(mes, viajes).map(({ dias, barras, carriles }) => (
        <div key={dias[0]} className="relative border-b border-border last:border-b-0">
          <div className="absolute inset-0 grid grid-cols-7 divide-x divide-border" aria-hidden="true">
            {dias.map(d => <span key={d} className={cn(!d.startsWith(mes) && 'bg-secondary/50')} />)}
          </div>
          <div className="relative grid min-h-20 grid-cols-7 content-start gap-y-1 pb-2 md:min-h-28" style={{ gridTemplateRows: `2.25rem repeat(${carriles}, 1.75rem)` }}>
            {dias.map((d, i) => (
              <time key={d} dateTime={d} aria-current={d === hoy ? 'date' : undefined} style={{ gridColumn: i + 1, gridRow: 1 }}
                className={cn('m-1 grid size-7 place-items-center rounded-full text-sm tabular-nums', d === hoy ? 'bg-foreground font-semibold text-background' : !d.startsWith(mes) && 'text-muted-foreground')}>
                {Number(d.slice(8))}
              </time>
            ))}
            {barras.map(({ v, col, ancho, carril, empieza, acaba }) => {
              const e = ESTADO[v.estado], texto = `${textoDestino(v.s.answers)} · ${v.s.nombre}`
              return (
                <Link key={v.s.id} to={`/admin/solicitudes/${v.s.id}`} title={texto} data-tone={e.tone}
                  aria-label={`${texto}, ${tramo(v.desde, v.hasta)}, ${e.label.toLowerCase()}`}
                  style={{ gridColumn: `${col + 1} / span ${ancho}`, gridRow: carril + 2 }}
                  className={cn('flex min-w-0 items-center overflow-hidden px-2 text-xs font-medium transition-opacity hover:opacity-85 md:text-sm', e.barra, empieza ? 'ml-1 rounded-l-full' : 'border-l-0', acaba ? 'mr-1 rounded-r-full' : 'border-r-0')}>
                  <span className="truncate">{texto}</span>
                </Link>
              )
            })}
          </div>
        </div>
      ))}
    </Card>
  )
}

const Lista = ({ children }: { children: React.ReactNode }) => <Card asChild pad="none" className="overflow-hidden"><ul className="divide-y divide-border">{children}</ul></Card>

function Fila({ s, fechas, nota, estado }: { s: AdminRequestRow; fechas: string; nota?: string; estado?: Viaje['estado'] }) {
  return (
    <li>
      <Link to={`/admin/solicitudes/${s.id}`} className="group flex items-center gap-4 p-3 transition-colors hover:bg-secondary/60 sm:p-4">
        <FotoSitio sitio={fotoDestino(s.answers)} icono={Compass} className="size-16 shrink-0 rounded-xl" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-serif text-xl font-medium">{textoDestino(s.answers)}</span>
          <span className="block truncate text-sm text-muted-foreground">{s.nombre}</span>
          <span className="block text-sm tabular-nums">{fechas}{nota && <span className="text-muted-foreground"> · {nota}</span>}</span>
          {estado && <Badge tone={ESTADO[estado].tone} className="mt-1.5 sm:hidden">{ESTADO[estado].label}</Badge>}
        </span>
        {estado && <Badge tone={ESTADO[estado].tone} className="hidden shrink-0 sm:inline-flex">{ESTADO[estado].label}</Badge>}
        <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </li>
  )
}

/** En una solicitud por decidir: con qué otros viajes coincidiría. */
export function Coincide({ s }: { s: Pick<AdminRequestRow, 'id' | 'answers'> }) {
  const { data } = useAllRequests(), { data: senales } = useSignals(), r = s.answers
  if (r.fechasModo !== 'exactas' || !data || !senales) return null
  const otros = tocan(repartir(data.filas, senales).viajes, r.desde, r.hasta).filter(v => v.s.id !== s.id)
  if (!otros.length) return null
  return (
    <p className="mt-3 text-[0.9375rem]">
      En esas fechas {otros.length === 1 ? 'hay otro viaje' : `hay otros ${otros.length} viajes`}: {otros.map(v => `${textoDestino(v.s.answers)} (${v.s.nombre}${v.estado === 'sin_confirmar' ? ', sin confirmar' : ''})`).join(', ')}.{' '}
      <Link to={`/admin/solicitudes/calendario?mes=${r.desde.slice(0, 7)}`} className="font-medium text-accent-foreground underline underline-offset-4">Ver el calendario</Link>
    </p>
  )
}
