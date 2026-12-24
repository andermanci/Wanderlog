import { useState } from 'react'
import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { toast } from 'sonner'
import { ArrowRight, Check, Copy, RefreshCw } from 'lucide-react'
import { Button } from '@/design'
import { resumen } from '@/features/bookings/resumen'
import { useBookings } from '@/lib/queries/bookings'
import { formatCurrency, formatDate } from '@/lib/utils'
import type { AdminRequest } from '@/types/database'
import { textoPrecios } from '../../../supabase/functions/_shared/encargo'
import { apuntar, cambiados, guardarAntes, leerAntes, pasadas } from './precios'

/** Antes de entregar: de cuándo son los precios de las reservas, y el encargo para que Claude vuelva a mirarlos. */
export function PreciosReservas({ s, viaje }: { s: AdminRequest; viaje: string }) {
  const { data, isError, refetch } = useBookings(viaje, true)
  const [antes, setAntes] = useState(() => leerAntes(viaje))
  if (isError && !data) return <p className="w-full text-sm text-muted-foreground">No se han podido cargar las reservas. <Button variant="ghost" size="sm" onClick={() => refetch()}>Reintentar</Button></p>
  if (!data) return null
  const { porHacer, falta, preciosDel } = resumen(data)
  if (!porHacer.length) return <p className="w-full text-[0.9375rem] text-muted-foreground">{data.length ? 'Ya está todo reservado.' : 'Este viaje no tiene nada en «Reservas»: pídeselo a Claude antes de entregarlo.'}</p>

  const viejas = pasadas(data, format(new Date(), 'yyyy-MM-dd')), cambios = antes ? cambiados(antes, data) : []
  const dif = new Map<string, number>()
  for (const c of cambios) dif.set(c.moneda, (dif.get(c.moneda) ?? 0) + c.ahora - c.antes)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoPrecios(viaje, s.answers, s))
      const a = apuntar(data!)
      guardarAntes(viaje, a)
      setAntes(a)
      toast.success('Copiado. Pégalo en Claude.')
    } catch {
      toast.error('No se ha podido copiar')
    }
  }

  return (
    <div className="mt-2 w-full rounded-2xl bg-sunken p-4">
      <p className="flex items-start gap-2.5 font-medium">
        <span data-tone={viejas.length ? 'warning' : 'success'} className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-tone-soft text-tone" aria-hidden="true">{viejas.length ? <RefreshCw className="size-3" /> : <Check className="size-3" strokeWidth={3} />}</span>
        {viejas.length ? 'Que Claude vuelva a mirar los precios' : 'Precios al día'}
      </p>
      <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">
        {porHacer.length === 1 ? 'Queda 1 reserva' : `Quedan ${porHacer.length} reservas`}{falta.length > 0 && `, ${falta.map(([m, n]) => formatCurrency(n, m)).join(' + ')}`}.
        {preciosDel && ` El precio más antiguo es del ${formatDate(preciosDel, "d 'de' MMMM")}.`}
      </p>
      {viejas.length > 0 && viejas.length < porHacer.length && (
        <p className="mt-1.5 break-words text-[0.9375rem] text-muted-foreground">Sin mirar: {viejas.slice(0, 4).map(b => b.title).join(', ')}{viejas.length > 4 && ` y ${viejas.length - 4} más`}.</p>
      )}
      {cambios.length > 0 && (
        <div className="mt-3 border-t border-border pt-3">
          <p className="text-sm font-medium">Ha cambiado desde que lo pediste</p>
          <ul className="mt-1.5 space-y-1.5 text-[0.9375rem]">
            {cambios.map(c => (
              <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="min-w-0 break-words">{c.titulo}</span>
                <span className="flex items-center gap-1.5 whitespace-nowrap tabular-nums"><s className="text-sm text-muted-foreground"><span className="sr-only">Antes: </span>{formatCurrency(c.antes, c.moneda)}</s><ArrowRight className="size-3.5 text-muted-foreground" aria-hidden="true" /><span className="font-medium">{formatCurrency(c.ahora, c.moneda)}</span></span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm font-medium tabular-nums">En total, {[...dif].map(([m, n]) => n === 0 ? 'lo mismo' : `${formatCurrency(Math.abs(n), m)} ${n > 0 ? 'más' : 'menos'}`).join(' y ')}.</p>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={copiar}><Copy aria-hidden="true" />Copiar encargo</Button>
        <Button asChild variant="ghost" size="sm"><Link to={`/trips/${viaje}/bookings`}>Ver las reservas</Link></Button>
      </div>
    </div>
  )
}
