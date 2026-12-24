import { useState } from 'react'
import { format } from 'date-fns'
import { Check, Pencil, Undo2 } from 'lucide-react'
import { Button, Card, Field, IconButton, Input } from '@/design'
import { useDeal } from '@/lib/queries/admin'
import { cn, formatDate } from '@/lib/utils'
import type { AdminRequest, Hito } from '@/types/database'
import { cuentas } from '../../../supabase/functions/_shared/tripRequest'
import { euros } from './propuesta/formato'
import { PidioYa } from './PidioYa'
import { cobro, esperaHasta, precioValido } from './solicitudes'

/** Lo acordado y lo cobrado. Es un apunte: aquí no se paga nada. */
export function Cobro({ s }: { s: AdminRequest }) {
  const c = cuentas(s.answers, s), { mitades, toca } = cobro(s)
  const apuntar = useDeal(s.id)
  const [nuevo, setNuevo] = useState<string | null>(null), [preguntar, setPreguntar] = useState(false)
  const espera = esperaHasta(s, format(new Date(), 'yyyy-MM-dd'))
  const n = precioValido(nuevo ?? ''), activa = s.status !== 'nueva' && s.status !== 'descartada'
  const pasos: { id: Hito; titulo: string; importe?: number; boton: string; at: string | null }[] = [
    { id: 'acepto', titulo: 'Ha dicho que sí', boton: 'Apuntar', at: s.acepto_at },
    ...(c.precio ? [
      { id: 'pago1' as const, titulo: 'Primera mitad', importe: mitades[0], boton: 'Cobrada', at: s.pago1_at },
      { id: 'pago2' as const, titulo: 'Segunda mitad', importe: mitades[1], boton: 'Cobrada', at: s.pago2_at },
    ] : []),
  ]
  const ultimo = pasos.findLast(p => p.at)?.id

  return (
    <Card>
      <h2 className="title-card">Precio y pagos</h2>
      {nuevo === null ? (
        <div className="mt-2 flex items-center justify-between gap-3">
          <p>
            <span className="font-serif text-3xl font-medium tabular-nums">{euros(c.precio)}</span>
            <span className="block text-sm text-muted-foreground">{c.precio === c.tarifa ? `Vuestra tarifa, ${c.dias} días` : `Por tarifa serían ${euros(c.tarifa)}`}</span>
          </p>
          {activa && !s.pago1_at && <IconButton label="Cambiar el precio" variant="outline" onClick={() => setNuevo(String(c.precio))}><Pencil aria-hidden="true" /></IconButton>}
        </div>
      ) : (
        <form className="mt-3 space-y-3" onSubmit={e => { e.preventDefault(); if (n !== null) apuntar.mutate({ p_precio: n }, { onSuccess: () => setNuevo(null) }) }}>
          <Field label="Precio acordado, en euros" error={n === null ? 'Un número entero, sin puntos ni comas.' : undefined}><Input autoFocus inputMode="numeric" value={nuevo} onChange={e => setNuevo(e.target.value.trim())} /></Field>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" size="sm" disabled={n === null} loading={apuntar.isPending}>Guardar</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setNuevo(null)}>Cancelar</Button>
          </div>
        </form>
      )}
      {activa && nuevo === null && (
        <ol className="mt-4 divide-y divide-border border-t border-border">
          {pasos.map(p => (
            <li key={p.id} className="flex min-h-14 items-center gap-3 py-2">
              <span className={cn('grid size-6 shrink-0 place-items-center rounded-full', p.at ? 'bg-primary text-primary-foreground' : 'border-2 border-border')} aria-hidden="true">{p.at && <Check className="size-3.5" strokeWidth={3} />}</span>
              <p className={cn('min-w-0 flex-1 text-[0.9375rem]', !p.at && p.id !== toca && 'text-muted-foreground')}>
                {p.titulo}
                {p.id === 'acepto' && p.at && c.precio > 0 && (
                  <span className="block text-sm text-muted-foreground">
                    {s.pidio_ya ? 'Pidió empezar ya' : espera ? `Podéis empezar el ${formatDate(espera, "d 'de' MMMM")}` : 'No pidió empezar ya'}
                    {s.status !== 'entregada' && <> · <button type="button" className="py-1 font-medium text-accent-foreground underline underline-offset-4" onClick={() => setPreguntar(true)}>Cambiar<span className="sr-only"> si pidió empezar ya</span></button></>}
                  </span>
                )}
                {(p.importe !== undefined || p.at) && <span className="block text-sm tabular-nums text-muted-foreground">{[p.importe !== undefined && euros(p.importe), p.at && formatDate(p.at, "d 'de' MMMM")].filter(Boolean).join(' · ')}</span>}
              </p>
              {p.id === toca && <Button variant="outline" size="sm" loading={apuntar.isPending} onClick={() => p.id === 'acepto' && c.precio ? setPreguntar(true) : apuntar.mutate({ p_hito: p.id, ...(p.id === 'acepto' && { p_precio: c.precio }) })}>{p.boton}<span className="sr-only">: {p.titulo}</span></Button>}
              {p.id === ultimo && <IconButton label={`Deshacer: ${p.titulo}`} variant="ghost" disabled={apuntar.isPending} onClick={() => apuntar.mutate({ p_hito: p.id, p_hecho: false })}><Undo2 aria-hidden="true" /></IconButton>}
            </li>
          ))}
        </ol>
      )}
      {c.total !== null && (
        <dl className="mt-1 space-y-2 border-t border-border pt-4 text-[0.9375rem] tabular-nums">
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Su presupuesto</dt><dd>{euros(c.total)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Le queda para el viaje</dt><dd className="font-medium">{euros(c.paraViaje!)}</dd></div>
        </dl>
      )}
      <PidioYa s={s} open={preguntar} onOpenChange={setPreguntar} />
    </Card>
  )
}
