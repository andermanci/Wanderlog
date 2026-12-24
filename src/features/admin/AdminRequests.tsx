import { useState } from 'react'
import { format } from 'date-fns'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, Compass, Inbox, Users, Wallet } from 'lucide-react'
import { Badge, Button, Card, Chip, Empty, Notice, Page, Skeleton } from '@/design'
import { PAGINA, useAdminRequests, useNewRequests } from '@/lib/queries/admin'
import { useTrips } from '@/lib/queries/trips'
import { cn, formatDate } from '@/lib/utils'
import type { AdminRequestRow, RequestStatus } from '@/types/database'
import { resumenGrupo, textoDestino, textoPresupuesto } from '../../../supabase/functions/_shared/tripRequest'
import { Paginacion } from './piezas'
import { FotoSitio } from './propuesta/Foto'
import { cobro, ESTADOS, esperaHasta, FALTA, fechasCortas, finDe, fotoDestino, nochesDe, reciente } from './solicitudes'

const GRUPOS = ['Por decidir', 'En marcha', 'Terminadas'] as const
/** Entregada pero sin cobrar del todo sigue en marcha. */
const grupoDe = (s: AdminRequestRow): typeof GRUPOS[number] => s.status === 'nueva' ? 'Por decidir' : s.status === 'aceptada' || s.status === 'en_revision' || cobro(s).falta ? 'En marcha' : 'Terminadas'

export function AdminRequestsPage() {
  const [estado, setEstado] = useState<RequestStatus | ''>('')
  const [page, setPage] = useState(0)
  const { data, isLoading, isError, refetch } = useAdminRequests(estado, page)
  const { data: nuevas = 0 } = useNewRequests()

  function filtrar(v: RequestStatus | '') {
    setEstado(v)
    setPage(0)
  }
  const grupos = GRUPOS.map(titulo => ({ titulo, filas: data?.filas.filter(s => grupoDe(s) === titulo) ?? [] })).filter(g => g.filas.length)

  return (
    <Page title="Solicitudes" subtitle={nuevas ? `${nuevas === 1 ? 'Hay una nueva' : `Hay ${nuevas} nuevas`} por decidir.` : 'Los viajes a medida que os piden desde la web.'} width="wide">
      <div role="group" aria-label="Filtrar por estado" className="no-scrollbar -mx-4 mb-8 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        <Chip selected={!estado} onClick={() => filtrar('')}>Todas</Chip>
        {(Object.keys(ESTADOS) as RequestStatus[]).map(id => (
          <Chip key={id} selected={estado === id} count={id === 'nueva' && nuevas ? nuevas : undefined} onClick={() => filtrar(id)}>{ESTADOS[id].plural}</Chip>
        ))}
      </div>

      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-80 rounded-2xl" />)}</div>
      ) : isError ? (
        // Un fallo no puede parecer «no hay solicitudes»: sería un cliente perdido.
        <Notice tone="danger" title="No se han podido cargar las solicitudes" action={<Button variant="outline" size="sm" onClick={() => refetch()}>Reintentar</Button>} />
      ) : !data?.filas.length ? (
        <Empty
          icon={Inbox}
          title={estado ? 'Ninguna en ese estado' : 'Todavía no hay solicitudes'}
          description={estado ? 'Prueba con otro estado.' : 'Cuando alguien rellene el formulario, aparecerá aquí y te llegará un correo.'}
        >
          {estado
            ? <Button variant="outline" onClick={() => filtrar('')}>Ver todas</Button>
            : <Button asChild variant="outline"><Link to="/solicitar">Ver el formulario</Link></Button>}
        </Empty>
      ) : (
        <>
          <div className="space-y-10">
            {grupos.map(g => (
              <section key={g.titulo}>
                <h2 className={cn('title-section mb-4', estado && 'sr-only')}>{g.titulo}</h2>
                <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{g.filas.map(s => <li key={s.id} className="min-w-0"><Tarjeta s={s} /></li>)}</ul>
              </section>
            ))}
          </div>
          <Paginacion page={page} total={data.total} porPagina={PAGINA} onChange={setPage} unidad="solicitudes" />
        </>
      )}
    </Page>
  )
}

function Tarjeta({ s }: { s: AdminRequestRow }) {
  const e = ESTADOS[s.status], r = s.answers, noches = nochesDe(r), { falta } = cobro(s), { data: viajes } = useTrips()
  const hoy = format(new Date(), 'yyyy-MM-dd'), espera = esperaHasta(s, hoy), vuelto = s.status === 'entregada' && reciente(finDe(s, viajes), hoy)
  const datos = [
    { i: CalendarDays, t: `${fechasCortas(r)} · ${noches} ${noches === 1 ? 'noche' : 'noches'}` },
    { i: Users, t: resumenGrupo(r) },
    { i: Wallet, t: textoPresupuesto(r) },
  ]
  return (
    <Card asChild interactive pad="none" className={cn('group flex h-full flex-col overflow-hidden', s.status === 'descartada' && 'opacity-70')}>
      <Link to={`/admin/solicitudes/${s.id}`}>
        <div className="relative h-44 shrink-0 overflow-hidden text-white">
          <FotoSitio sitio={fotoDestino(r)} icono={Compass} className="size-full transition-transform duration-500 group-hover:scale-105" />
          <span className="absolute inset-0 bg-linear-to-t from-black/75 via-black/15 to-transparent" />
          <Badge tone={e.tone} solid className="absolute left-4 top-4">{e.label}</Badge>
          <div className="absolute inset-x-4 bottom-3.5">
            <h3 className="line-clamp-2 break-words font-serif text-2xl font-medium leading-tight">{textoDestino(r)}</h3>
            <p className="truncate text-sm text-white/90">{s.nombre}</p>
          </div>
        </div>
        <ul className="space-y-2 p-4 text-[0.9375rem]">
          {datos.map(({ i: Icono, t }) => <li key={t} className="flex gap-2.5"><Icono className="mt-0.5 size-4.5 shrink-0 text-muted-foreground" aria-hidden="true" /><span className="min-w-0">{t}</span></li>)}
        </ul>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-sm">
          <span className="font-medium text-accent-foreground">{falta ? FALTA[falta] : espera ? `Podéis empezar el ${formatDate(espera, "d 'de' MMMM")}` : vuelto ? 'Ya han vuelto: pide su opinión' : e.toca}<ArrowRight className="ml-1 inline size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></span>
          <span className="shrink-0 text-xs text-muted-foreground"><span className="sr-only">Recibida el </span>{formatDate(s.created_at, 'd MMM')}</span>
        </div>
      </Link>
    </Card>
  )
}
