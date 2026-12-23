import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { CircleAlert, PartyPopper, Plus, TicketCheck } from 'lucide-react'
import { Button, Confirm, Empty, Page, Progress, Section, Skeleton, Stack } from '@/design'
import { useBookings, useDeleteBooking, useSetBookingDone } from '@/lib/queries/bookings'
import { canEditRole, useTripRole } from '@/lib/queries/sharing'
import { useTrip } from '@/lib/queries/trips'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { TripBooking } from '@/types/database'
import { BookingEditPanel } from './BookingEditPanel'
import { BookingTicket } from './BookingTicket'
import { resumen } from './resumen'

const dinero = (list: [string, number][]) => list.map(([c, n]) => formatCurrency(n, c)).join(' + ')

/** Lo que falta por reservar, en orden y con el enlace hecho. */
export function BookingsPage() {
  const { tripId = '' } = useParams<{ tripId: string }>()
  const { data: trip } = useTrip(tripId)
  const { data, isLoading, isError, refetch } = useBookings(tripId)
  const { data: role } = useTripRole(tripId)
  const canEdit = canEditRole(role)
  const setDone = useSetBookingDone(tripId)
  const remove = useDeleteBooking(tripId)
  // Las que se han abierto en esta visita: al volver de la otra web se pregunta por ellas.
  const [abiertas, setAbiertas] = useState<ReadonlySet<string>>(new Set())
  const [edit, setEdit] = useState<{ booking: TripBooking | null; n: number } | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [toDelete, setToDelete] = useState<TripBooking | null>(null)

  const list = data ?? []
  const { porHacer, hechas, falta, reservado, preciosDel } = resumen(list)
  const hoy = format(new Date(), 'yyyy-MM-dd')

  // `n` cambia en cada apertura para que el formulario empiece limpio.
  const openEdit = (booking: TripBooking | null) => { setEdit(o => ({ booking, n: (o?.n ?? 0) + 1 })); setEditOpen(true) }

  const ticket = (b: TripBooking, i: number) => (
    <BookingTicket
      key={b.id} booking={b} tripId={tripId} hoy={hoy} numero={i + 1} canEdit={canEdit}
      siguiente={!b.booked_at && i === 0} abierta={abiertas.has(b.id)}
      onAbrir={() => setAbiertas(s => new Set(s).add(b.id))}
      onDone={done => {
        setDone.mutate({ id: b.id, done })
        if (!done) setAbiertas(s => { const n = new Set(s); n.delete(b.id); return n })
      }}
      onEdit={() => openEdit(b)} onDelete={() => setToDelete(b)}
    />
  )

  return (
    <Page
      title="Reservas"
      subtitle="Lo que hay que reservar, en el orden que conviene. Abre cada enlace, reserva y márcala."
      back={{ to: `/trips/${tripId}`, label: 'Inicio del viaje' }}
      actions={canEdit && list.length > 0 && <Button variant="outline" onClick={() => openEdit(null)}><Plus /> Añadir</Button>}
    >
      {isLoading ? (
        <div className="space-y-4">{[0, 1, 2].map(i => <Skeleton key={i} className="h-44 rounded-2xl" />)}</div>
      ) : isError && !data ? (
        <Empty icon={CircleAlert} title="No se han podido cargar las reservas" description="Comprueba la conexión y prueba otra vez.">
          <Button variant="primary" onClick={() => refetch()}>Reintentar</Button>
        </Empty>
      ) : list.length === 0 ? (
        <Empty
          icon={TicketCheck} title="No hay nada por reservar"
          description={canEdit ? 'Apunta aquí los vuelos, el alojamiento y las entradas, cada uno con su enlace.' : 'Cuando haya algo que reservar, lo verás aquí con su enlace.'}
        >
          {canEdit && <Button variant="primary" onClick={() => openEdit(null)}><Plus /> Añadir la primera</Button>}
        </Empty>
      ) : (
        <Stack>
          <section aria-label="Cómo van las reservas">
            {porHacer.length === 0 ? (
              <div className="flex items-center gap-4">
                <span data-tone="success" className="grid size-14 shrink-0 place-items-center rounded-full bg-tone-soft text-tone"><PartyPopper className="size-6" aria-hidden="true" /></span>
                <div>
                  <p className="title-page">Todo reservado</p>
                  <p className="text-[0.9375rem] text-muted-foreground">
                    {canEdit
                      ? <>Guarda los billetes en la <Link to={`/trips/${tripId}/documents`} className="text-accent-foreground underline underline-offset-2">cartera</Link> para tenerlos a mano.</>
                      : 'Ya no queda nada pendiente. Guarda bien los correos de confirmación.'}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
                  <p className="title-page">{porHacer.length === 1 ? 'Falta 1 reserva' : `Faltan ${porHacer.length} reservas`}</p>
                  {falta.length > 0 && <p className="text-[0.9375rem] text-muted-foreground"><span className="font-semibold tabular-nums text-foreground">{dinero(falta)}</span> por pagar</p>}
                </div>
                <Progress value={(hechas.length / list.length) * 100} tone="success" label="Reservas hechas" className="mt-3" />
                {preciosDel && <p className="mt-2.5 text-sm text-muted-foreground">Precios vistos el {formatDate(preciosDel, "d 'de' MMMM")}. Pueden cambiar hasta que reserves.</p>}
              </>
            )}
          </section>

          {porHacer.length > 0 && <ol className="space-y-4">{porHacer.map(ticket)}</ol>}

          {hechas.length > 0 && (
            <Section title="Ya reservado" description={reservado.length > 0 ? dinero(reservado) : undefined}>
              <ul className="space-y-2.5">{hechas.map(ticket)}</ul>
            </Section>
          )}
        </Stack>
      )}

      {edit && (
        <BookingEditPanel
          key={edit.n} tripId={tripId} currency={trip?.default_currency ?? 'EUR'} booking={edit.booking}
          order={Math.max(0, ...list.map(b => b.order_index + 1))} open={editOpen} onOpenChange={setEditOpen}
        />
      )}
      <Confirm
        open={!!toDelete} onOpenChange={o => { if (!o) setToDelete(null) }} danger loading={remove.isPending}
        title={`¿Borrar «${toDelete?.title ?? ''}»?`} description="Se quita de la lista. Si ya la reservaste, la reserva sigue en pie."
        confirmLabel="Borrar" onConfirm={() => toDelete && remove.mutate(toDelete.id, { onSuccess: () => setToDelete(null) })}
      />
    </Page>
  )
}
