import { Fragment, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { BookHeart, ChevronDown, CornerDownRight, Headphones, Plus, StickyNote, TrainFront } from 'lucide-react'
import { Badge, Button, IconButton } from '@/design'
import { cn } from '@/lib/utils'
import { weatherIcon, type DayWeather } from '@/lib/queries/weather'
import { useSetActivityDone, useUpdateDayCities } from '@/lib/queries/itinerary'
import { formatDayTotal, pairKey } from '@/lib/travelTime'
import { dayCities, resolveNames } from '@/lib/cities'
import { dayOrderOf, type Lodging } from '@/lib/lodging'
import { groupLabel, pathsForDay, segmentsForDay } from '@/lib/groups'
import type { Activity, DestinationGuide, ItineraryDay } from '@/types/database'
import { TravelConnector } from './transit/TravelConnector'
import { ActivityCard, LodgingRow, TimelineGap } from './ActivityCard'
import { TIMELINE } from './timeline'
import { DayAlerts } from './DayAlerts'
import { ConflictBadge, DayCities, DayConflicts, DayDriftNote } from './DayBits'
import type { PlanData } from './usePlanData'
import { usePlanStore } from './planStore'
import { SplitBlock } from './SplitBlock'

interface DayCardProps {
  tripId: string
  day: ItineraryDay
  index: number
  plan: PlanData
  guides: DestinationGuide[] | undefined
  weather: DayWeather | undefined
  hasJournal: boolean
  onJournal: (day: ItineraryDay) => void
  onDelete: (a: Activity) => void
}

// Zona soltable del día: permite soltar una actividad aunque el día esté vacío.
function Droppable({ id, children }: { id: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div ref={setNodeRef} className={cn('rounded-2xl transition-shadow', isOver && 'ring-2 ring-primary/50 ring-offset-4 ring-offset-background')}>
      {children}
    </div>
  )
}

/** Un día del plan: cabecera con lo que se puede hacer ese día (con texto), y debajo su línea de tiempo. */
export function DayCard({ tripId, day, index, plan, guides, weather, hasJournal, onJournal, onDelete }: DayCardProps) {
  const navigate = useNavigate()
  const updateDayCities = useUpdateDayCities()
  const setActivityDone = useSetActivityDone()
  const { editMode, canEdit, legs, travelTimes, legSeverity, setTransitScope } = plan

  const todayStr = format(new Date(), 'yyyy-MM-dd')
  const isToday = day.date === todayStr
  const isPast = day.date < todayStr
  const date = parseISO(day.date)
  const collapsed = plan.collapsedDays.has(day.id)
  const [addingNote, setAddingNote] = useState(false)

  const dayActs = (plan.activitiesByDay.get(day.id) ?? []).filter(a => a.type !== 'hotel')
  const arrivals = plan.arrivalsByDay.get(day.id) ?? []
  const lodging = plan.lodgingByDay.get(day.id) ?? []
  const conflicts = plan.conflictsByDay.get(day.id) ?? []
  const drift = plan.driftByDay.get(day.id)
  const dt = plan.transitByDay.get(day.id)
  // Los hoteles se ordenan junto al resto: lista combinada por order_index.
  const items = [
    ...dayActs.map(a => ({ id: a.id, order: a.order_index, act: a as Activity | null, lodge: null as Lodging | null })),
    ...lodging.map(l => ({ id: l.activity.id, order: dayOrderOf(l.activity, day.id), act: null as Activity | null, lodge: l as Lodging | null })),
  ].sort((x, y) => x.order - y.order)
  const titleOf = (it: typeof items[number]) => it.act?.title ?? it.lodge?.activity.title
  // El día en tramos: lo que se hace juntos y los ratos en que el grupo se separa
  // (src/lib/groups.ts). Sin separaciones es un único tramo común: lo de siempre.
  const segments = segmentsForDay(items, plan.travelerIds, it => (it.act ?? it.lodge?.activity)?.traveler_ids)
  const viewAs = usePlanStore(s => s.viewAs[tripId] ?? null)

  const morningHotel = plan.morningHotelFor(day.id)
  const morningKey = morningHotel && items[0] ? pairKey(morningHotel.id, items[0].id) : null
  // El hotel de la mañana como fila, para el primer trayecto de un día que empieza separado.
  const morningItem = morningHotel ? { id: morningHotel.id, order: -1, act: morningHotel as Activity | null, lodge: null as Lodging | null } : undefined
  // Suma de los trayectos ya resueltos (los que faltan simplemente no cuentan).
  // Si el grupo se separa, cuenta el recorrido más largo: nadie hace los dos.
  const travelSeconds = Math.max(0, ...pathsForDay(plan.legItemsFor(day.id), plan.travelerIds, a => a.traveler_ids).map(path =>
    path.items.slice(0, -1).reduce((sum, it, i) => sum + (legs.get(pairKey(it.id, path.items[i + 1].id))?.durationSeconds ?? 0), 0)))

  const hasDayAudioguide = plan.audioguideReadyDayIds.has(day.id)
  const cities = resolveNames(dayCities(day), guides)
  const drivingLegs = dt?.legs.size ?? 0

  // Un día sin nada no dice «0 actividades»: ya se ve que está vacío.
  const meta = [
    dayActs.length > 0 && `${dayActs.length} ${dayActs.length === 1 ? 'actividad' : 'actividades'}`,
    arrivals.length > 0 && `${arrivals.length} ${arrivals.length === 1 ? 'llegada' : 'llegadas'}`,
    travelSeconds > 0 && formatDayTotal(travelSeconds),
  ].filter(Boolean).join(' · ')

  const connector = (key: string, fromName?: string, toName?: string, label?: string) => (
    <TimelineGap key={`conn-${key}`}>
    <TravelConnector
      leg={legs.get(key)}
      severity={legSeverity.get(key)}
      transit={dt?.routes.get(key)}
      drive={travelTimes.get(key)}
      from={dt?.legs.get(key)?.origin}
      to={dt?.legs.get(key)?.destination}
      fromName={fromName}
      toName={toName}
      label={label}
      onRedoTransit={canEdit ? () => setTransitScope({ dayIds: [day.id], label: 'para corregirlo', onlyKey: key }) : undefined}
    />
    </TimelineGap>
  )

  const renderCard = (it: typeof items[number], sayWho: boolean) => it.lodge
    ? <LodgingRow key={it.id} tripId={tripId} lodging={it.lodge} sortableId={`${it.id}::${day.id}`} editMode={editMode} />
    : (
      <ActivityCard
        key={it.id} tripId={tripId} activity={it.act!} sortableId={`${it.id}::${day.id}`}
        attachments={plan.tripAttachments?.filter(a => a.activity_id === it.id)}
        hasAudioguide={plan.audioguideReadyIds.has(it.id)}
        editMode={editMode} currency={plan.trip?.default_currency || undefined}
        // Dentro de una rama ya lo dice su cabecera.
        travelers={sayWho ? plan.travelers : undefined}
        onEdit={a => navigate(`/trips/${tripId}/itinerary/${a.id}/edit`)}
        onDelete={onDelete}
        onToggleDone={a => setActivityDone.mutate({ id: a.id, done: !a.done, tripId })}
      />
    )

  return (
    <section id={`day-${day.date}`} data-day={day.id} className="scroll-mt-4" aria-label={format(date, "EEEE d 'de' MMMM", { locale: es })}>
      {/* Cabecera pegada arriba mientras se recorre el día: siempre se sabe en cuál estás. */}
      <header className={"sticky top-0 z-20 -mx-4 flex items-center gap-3 bg-background px-4 pb-2 pt-3 md:-mx-6 md:px-6"}>
        {/* Los días pasados se apagan, pero la cabecera sigue opaca: tapa lo que pasa por debajo. */}
        <div className={cn('min-w-0 flex-1', isPast && 'opacity-70')}>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={cn('eyebrow', isToday && 'text-accent-foreground')}>Día {index + 1}</span>
            {isToday && <Badge tone="primary" solid>Hoy</Badge>}
            <ConflictBadge conflicts={conflicts} />
          </p>
          <h2 className="mt-0.5 font-serif text-xl font-medium leading-tight tracking-tight md:text-[1.75rem]">
            <span className="first-letter:uppercase inline-block">{format(date, 'EEEE d', { locale: es })}</span>
            {/* En móvil el mes va abreviado para que la fecha quepa en una línea. */}
            <span className="text-muted-foreground/70 sm:hidden"> {format(date, 'MMM', { locale: es }).replace('.', '')}</span>
            <span className="hidden text-muted-foreground/70 sm:inline"> de {format(date, 'MMMM', { locale: es })}</span>
          </h2>
        </div>
        {weather && (
          <span className={cn('flex shrink-0 items-center gap-1 text-sm', isPast && 'opacity-70')} aria-label={`Previsión: máxima ${weather.tmax} grados, mínima ${weather.tmin}`}>
            <span className="text-xl leading-none" aria-hidden="true">{weatherIcon(weather.code)}</span>
            <span className="font-semibold tabular-nums">{weather.tmax}°</span>
            <span className="tabular-nums text-muted-foreground">{weather.tmin}°</span>
          </span>
        )}
        <IconButton label={collapsed ? 'Desplegar el día' : 'Plegar el día'} size="sm" variant="secondary" aria-expanded={!collapsed} onClick={() => plan.toggleDay(day.id)}>
          <ChevronDown className={cn('transition-transform duration-200', collapsed && '-rotate-90')} />
        </IconButton>
      </header>

      {!collapsed && (
        <div className="mt-1 space-y-3">
          {meta && <p className="text-sm text-muted-foreground">{meta}</p>}
          <DayCities
            tripId={tripId} cities={cities} guides={guides} editMode={editMode}
            onChange={next => updateDayCities.mutate({ id: day.id, cities: next, tripId })}
          />
          <DayDriftNote drift={drift} who={drift?.travelerIds ? groupLabel(drift.travelerIds, plan.travelers) : undefined} />

          {/* Lo que se puede hacer con el día, con su nombre. Editando, lo primero es añadir. */}
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
            {editMode && items.length > 0 && (
              <Button variant="outline" size="sm" asChild>
                <Link to={`/trips/${tripId}/itinerary/new?day=${day.id}`}><Plus /> Añadir</Link>
              </Button>
            )}
            {editMode && (
              <Button variant="outline" size="sm" onClick={() => setAddingNote(true)}><StickyNote /> Nota</Button>
            )}
            <Button variant={hasDayAudioguide ? 'soft' : 'outline'} size="sm" asChild>
              <Link to={`/trips/${tripId}/dias/${day.id}/audioguide`}><Headphones /> {hasDayAudioguide ? 'Escuchar audioguía' : 'Audioguía'}</Link>
            </Button>
            <Button variant={hasJournal ? 'soft' : 'outline'} size="sm" onClick={() => onJournal(day)}>
              <BookHeart /> {hasJournal ? 'Ver diario' : 'Diario'}
            </Button>
            {editMode && drivingLegs > 0 && (
              <Button
                variant="outline" size="sm"
                title={dt!.pending.length > 0 ? `${dt!.pending.length} trayectos en coche sin ruta` : 'Volver a pedir las rutas de este día'}
                onClick={() => setTransitScope({ dayIds: [day.id], label: format(date, "'el' EEEE d", { locale: es }) })}
              >
                <TrainFront /> Transporte público
              </Button>
            )}
          </div>

          <DayConflicts conflicts={conflicts} />
          <DayAlerts tripId={tripId} day={day} alerts={plan.alertsByDay.get(day.id) ?? []} editMode={editMode} adding={addingNote} onAddingChange={setAddingNote} />

          {/* Llegadas de algo que empezó otro día (continuación, no se repite entero). */}
          {arrivals.map(a => {
            const dep = plan.dayDateById.get(a.day_id)
            return (
              <Link
                key={`arr-${a.id}`} to={`/trips/${tripId}/itinerary/${a.id}`}
                className="flex min-h-11 items-center gap-2.5 rounded-xl border border-dashed border-border-strong px-3.5 text-sm transition-colors hover:border-primary"
              >
                <CornerDownRight className="size-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate font-medium">{a.title}</span>
                <span className="shrink-0 text-muted-foreground">
                  {a.end_time ? `Llega a las ${a.end_time.slice(0, 5)}` : 'Llega hoy'}
                  {dep && ` · salió el ${format(parseISO(dep), 'd MMM', { locale: es })}`}
                </span>
              </Link>
            )
          })}

          <Droppable id={day.id}>
            <SortableContext items={items.map(it => `${it.id}::${day.id}`)} strategy={verticalListSortingStrategy}>
              {items.length === 0 ? (
                editMode ? (
                  <button
                    type="button" onClick={() => navigate(`/trips/${tripId}/itinerary/new?day=${day.id}`)}
                    className="flex h-16 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border-strong text-[0.9375rem] font-medium text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                  >
                    <Plus className="size-4.5" aria-hidden="true" /> Añadir algo a este día
                  </button>
                ) : <p className="py-2 text-sm text-muted-foreground">Día libre: no hay nada planeado.</p>
              ) : (
                // UN solo raíl para todo el día: los ratos en que el grupo se separa van
                // en la misma línea de tiempo y al mismo ancho, no en una caja aparte.
                <div className={TIMELINE}>
                  {segments.map((seg, si) => {
                    const prev = segments[si - 1], next = segments[si + 1]
                    if (seg.kind === 'common') {
                      return (
                        <Fragment key={`seg-${si}`}>
                          {si === 0 && morningHotel && morningKey && legs.get(morningKey)
                            && connector(morningKey, morningHotel.title, titleOf(seg.items[0]), `Sales de ${morningHotel.title}`)}
                          {seg.items.flatMap((it, i) => {
                            const after = seg.items[i + 1]
                            return after ? [renderCard(it, true), connector(pairKey(it.id, after.id), titleOf(it), titleOf(after))] : [renderCard(it, true)]
                          })}
                        </Fragment>
                      )
                    }
                    // El grupo se separa: una rama por grupo. La parada común de antes
                    // (o el hotel de la mañana) y la de después dan el primer y el último trayecto.
                    const before = prev?.kind === 'common' ? prev.items[prev.items.length - 1] : si === 0 ? morningItem : undefined
                    const after = next?.kind === 'common' ? next.items[0] : undefined
                    return (
                      <SplitBlock
                        key={`seg-${si}`}
                        branches={seg.branches} free={seg.free} travelers={plan.travelers}
                        before={before} after={after}
                        idOf={it => it.id} titleOf={titleOf}
                        timeOf={it => (it.act ?? it.lodge?.activity)?.start_time?.slice(0, 5) ?? null}
                        renderCard={it => renderCard(it, false)}
                        connector={(from, to, label) => legs.get(pairKey(from.id, to.id)) || dt?.legs.has(pairKey(from.id, to.id))
                          ? connector(pairKey(from.id, to.id), titleOf(from), titleOf(to), label) : null}
                        viewAs={viewAs}
                        addHref={editMode ? ids => `/trips/${tripId}/itinerary/new?day=${day.id}&quien=${ids.join(',')}` : undefined}
                      />
                    )
                  })}
                </div>
              )}
            </SortableContext>
          </Droppable>
        </div>
      )}
    </section>
  )
}
