import { useState, type FormEvent } from 'react'
import { Button, Field, Input, Panel, Select, Textarea } from '@/design'
import { useSaveBooking } from '@/lib/queries/bookings'
import type { TripBooking } from '@/types/database'

const KINDS: [TripBooking['kind'], string][] = [
  ['flight', 'Vuelo'], ['hotel', 'Alojamiento'], ['transport', 'Transporte'],
  ['activity', 'Entrada o actividad'], ['restaurant', 'Mesa en un restaurante'], ['other', 'Otra cosa'],
]

interface BookingEditPanelProps {
  tripId: string
  currency: string
  /** null = nueva. */
  booking: TripBooking | null
  order: number
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function BookingEditPanel({ tripId, currency, booking: b, order, open, onOpenChange }: BookingEditPanelProps) {
  const save = useSaveBooking(tripId)
  const [f, setF] = useState({
    kind: b?.kind ?? 'activity' as TripBooking['kind'], title: b?.title ?? '', details: b?.details ?? '',
    provider: b?.provider ?? '', link: b?.link ?? '', date_start: b?.date_start ?? '', date_end: b?.date_end ?? '',
    price: b?.price != null ? String(b.price) : '', price_seen_on: b?.price_seen_on ?? '', book_by: b?.book_by ?? '',
  })
  const [tried, setTried] = useState(false)
  const put = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(o => ({ ...o, [k]: e.target.value }))

  const errors = {
    title: f.title.trim() ? undefined : 'Escribe qué hay que reservar',
    link: !f.link.trim() || /^https?:\/\/\S+$/i.test(f.link.trim()) ? undefined : 'Tiene que ser una dirección completa, con https://',
    date_end: f.date_start && f.date_end && f.date_end < f.date_start ? 'Es anterior a la de inicio' : undefined,
    price: !f.price || Number(f.price) >= 0 ? undefined : 'No puede ser negativo',
  }
  const err = (k: keyof typeof errors) => (tried ? errors[k] : undefined)

  function submit(e: FormEvent) {
    e.preventDefault()
    setTried(true)
    if (Object.values(errors).some(Boolean)) return
    save.mutate({
      id: b?.id, order,
      values: {
        kind: f.kind, title: f.title.trim(), details: f.details.trim() || null, provider: f.provider.trim() || null,
        link: f.link.trim() || null, date_start: f.date_start || null, date_end: f.date_end || null,
        price: f.price ? Number(f.price) : null, currency: b?.currency ?? currency,
        price_seen_on: f.price_seen_on || null, book_by: f.book_by || null,
      },
    }, { onSuccess: () => onOpenChange(false) })
  }

  return (
    <Panel
      open={open} onOpenChange={onOpenChange} title={b ? 'Editar reserva' : 'Nueva reserva'}
      description="Lo verá todo el que tenga acceso al viaje."
      footer={<Button variant="primary" type="submit" form="reserva" loading={save.isPending}>Guardar</Button>}
    >
      <form id="reserva" onSubmit={submit} noValidate className="space-y-5">
        <Field label="Qué es">
          <Select value={f.kind} onChange={put('kind')}>{KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        </Field>
        <Field label="Nombre" error={err('title')}><Input value={f.title} onChange={put('title')} maxLength={200} placeholder="Vuelo de ida y vuelta a Tokio" /></Field>
        <Field label="Enlace para reservar" optional error={err('link')}><Input value={f.link} onChange={put('link')} inputMode="url" placeholder="https://…" /></Field>
        <Field label="Dónde se reserva" optional hint="Sale en el botón: «Reservar en Booking»."><Input value={f.provider} onChange={put('provider')} maxLength={40} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Desde" optional><Input type="date" value={f.date_start} onChange={put('date_start')} /></Field>
          <Field label="Hasta" optional error={err('date_end')}><Input type="date" value={f.date_end} onChange={put('date_end')} /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Precio total (${b?.currency ?? currency})`} optional error={err('price')}><Input type="number" step="0.01" min="0" inputMode="decimal" value={f.price} onChange={put('price')} /></Field>
          <Field label="Precio visto el" optional><Input type="date" value={f.price_seen_on} onChange={put('price_seen_on')} /></Field>
        </div>
        <Field label="Mejor reservar antes del" optional><Input type="date" value={f.book_by} onChange={put('book_by')} /></Field>
        <Field label="Detalles" optional hint="Para cuántos es, qué tarifa elegir, si se puede cancelar…"><Textarea rows={4} value={f.details} onChange={put('details')} /></Field>
      </form>
    </Panel>
  )
}
