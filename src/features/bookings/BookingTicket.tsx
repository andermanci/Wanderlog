import { useNavigate } from 'react-router-dom'
import { Check, ExternalLink, Pencil, Trash2, Undo2, Wallet } from 'lucide-react'
import { ActivityIcon, Badge, Button, Menu } from '@/design'
import { cn, formatCurrency, formatDate } from '@/lib/utils'
import type { TripBooking } from '@/types/database'
import { plazo } from './resumen'

const KIND_LABEL: Record<TripBooking['kind'], string> = {
  flight: 'Vuelo', hotel: 'Alojamiento', transport: 'Transporte', activity: 'Entrada', restaurant: 'Mesa', other: 'Reserva',
}

function fechas(b: TripBooking): string | null {
  if (!b.date_start) return null
  if (!b.date_end || b.date_end === b.date_start) return formatDate(b.date_start, "EEE d 'de' MMMM")
  const mismoMes = b.date_start.slice(0, 7) === b.date_end.slice(0, 7)
  return `${formatDate(b.date_start, mismoMes ? 'd' : "d 'de' MMMM")} – ${formatDate(b.date_end, "d 'de' MMMM")}`
}

interface BookingTicketProps {
  booking: TripBooking
  tripId: string
  hoy: string
  /** Su puesto en la lista de pendientes. */
  numero: number
  /** La primera pendiente: su botón es el principal de la pantalla. */
  siguiente: boolean
  /** Ya se ha abierto su enlace: toca preguntar si ha ido bien. */
  abierta: boolean
  canEdit: boolean
  onAbrir: () => void
  onDone: (done: boolean) => void
  onEdit: () => void
  onDelete: () => void
}

/** Una reserva con forma de billete: qué es a un lado y, tras la línea de corte, el precio y el botón. */
export function BookingTicket({
  booking: b, tripId, hoy, numero, siguiente, abierta, canEdit, onAbrir, onDone, onEdit, onDelete,
}: BookingTicketProps) {
  const navigate = useNavigate()
  const done = !!b.booked_at
  const cuando = fechas(b)
  // «SINAC (web oficial)»: el nombre en el botón y la aclaración debajo.
  const [, web, aclaracion] = /^(.+?)\s*\(([^()]+)\)$/.exec(b.provider ?? '') ?? [null, b.provider, null]
  const p = plazo(b.book_by, hoy)
  const menu = (canEdit || done) && (
    <Menu
      label={`Más opciones de ${b.title}`} triggerSize="sm"
      items={[
        done && { label: 'Guardar el billete', icon: Wallet, onSelect: () => navigate(`/trips/${tripId}/documents?nuevo=1`) },
        done && { label: 'Aún no está reservada', icon: Undo2, onSelect: () => onDone(false) },
        canEdit && { label: 'Editar', icon: Pencil, onSelect: onEdit },
        canEdit && { label: 'Borrar', icon: Trash2, danger: true, separated: true, onSelect: onDelete },
      ]}
    />
  )

  if (done) {
    return (
      <li className="flex items-center gap-3.5 rounded-2xl border border-border bg-card/60 py-3 pl-4 pr-2.5">
        <span data-tone="success" className="grid size-10 shrink-0 place-items-center rounded-full bg-tone-soft text-tone">
          <Check className="size-5" aria-label="Reservada" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-medium leading-snug">{b.title}</p>
          <p className="text-sm text-muted-foreground">
            {[cuando, b.price != null && formatCurrency(b.price, b.currency)].filter(Boolean).join(' · ')}
          </p>
        </div>
        {menu}
      </li>
    )
  }

  return (
    <li
      data-tone={b.kind}
      className={cn(
        'relative flex flex-col rounded-2xl border bg-card shadow-card sm:flex-row',
        siguiente ? 'border-tone shadow-raised' : 'border-border',
      )}
    >
      <div className="flex min-w-0 flex-1 gap-4 p-5">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-tone-soft text-tone">
          <ActivityIcon type={b.kind} className="size-5.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow"><span className="text-tone">{numero}. {KIND_LABEL[b.kind]}</span></p>
          <h3 className="mt-0.5 font-serif text-xl font-medium leading-tight tracking-tight">{b.title}</h3>
          {cuando && <p className="mt-1.5 text-[0.9375rem] font-medium">{cuando}</p>}
          {b.details && <p className="mt-1 whitespace-pre-line text-[0.9375rem] leading-relaxed text-muted-foreground">{b.details}</p>}
          {b.book_by && (
            <Badge tone={p === 'bien' ? 'neutral' : p === 'pasado' ? 'danger' : 'warning'} className="mt-3">
              {p === 'pasado' ? 'Convenía reservar antes del ' : 'Mejor antes del '}{formatDate(b.book_by, "d 'de' MMMM")}
            </Badge>
          )}
        </div>
        {menu && <div className="-mr-2.5 -mt-2">{menu}</div>}
      </div>

      {/* La línea de corte del billete, con sus dos muescas. */}
      <div aria-hidden="true" className="relative mx-5 border-t border-dashed border-border-strong sm:mx-0 sm:my-5 sm:border-l sm:border-t-0">
        <span className="absolute -left-[1.6875rem] -top-[0.4375rem] size-3.5 rounded-full border border-border bg-background [clip-path:inset(0_0_0_50%)] sm:-left-[0.4375rem] sm:-top-[1.6875rem] sm:[clip-path:inset(50%_0_0_0)]" />
        <span className="absolute -right-[1.6875rem] -top-[0.4375rem] size-3.5 rounded-full border border-border bg-background [clip-path:inset(0_50%_0_0)] sm:-bottom-[1.6875rem] sm:-left-[0.4375rem] sm:right-auto sm:top-auto sm:[clip-path:inset(0_0_50%_0)]" />
      </div>

      <div className="flex flex-col justify-center gap-3 p-5 pt-4 sm:w-60 sm:shrink-0 sm:pt-5">
        <p className="flex items-baseline justify-between gap-2 sm:block">
          <span className={b.price != null ? 'font-serif text-3xl font-medium tracking-tight tabular-nums' : 'text-[0.9375rem] font-medium'}>
            {b.price != null ? formatCurrency(b.price, b.currency) : 'Sin precio apuntado'}
          </span>
          {b.price != null && <span className="text-sm text-muted-foreground sm:block">en total</span>}
        </p>
        {abierta && <p role="status" className="text-sm font-medium">¿Ha ido bien? Márcala y pasamos a la siguiente.</p>}
        {b.link && (
          <Button variant={abierta ? 'outline' : siguiente ? 'primary' : 'secondary'} block asChild className="h-auto min-h-11 whitespace-normal px-4 py-2 text-center leading-tight">
            <a href={b.link} target="_blank" rel="noopener noreferrer" onClick={onAbrir}>
              {/* El nombre de la web puede ser largo: pasa a dos líneas en vez de salirse. */}
              <span className="min-w-0 text-balance wrap-anywhere">{abierta ? 'Volver a abrir' : web ? `Reservar en ${web}` : 'Reservar'}</span> <ExternalLink aria-hidden="true" />
            </a>
          </Button>
        )}
        {b.link && aclaracion && <p className="-mt-1.5 text-center text-xs text-muted-foreground first-letter:uppercase">{aclaracion}</p>}
        <Button variant={abierta || (!b.link && siguiente) ? 'primary' : 'ghost'} block onClick={() => onDone(true)}>
          <Check aria-hidden="true" /> Ya está reservada
        </Button>
      </div>
    </li>
  )
}
