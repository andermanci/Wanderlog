import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button, Card, Chip, Field, IconButton, Input, Notice, Skeleton } from '@/design'
import { useLogTime, useDeleteTime, useTime } from '@/lib/queries/admin'
import { formatDate } from '@/lib/utils'
import type { AdminRequest, FaseTiempo } from '@/types/database'
import { cuentas } from '../../../supabase/functions/_shared/tripRequest'
import { duracion, euros } from './propuesta/formato'
import { euroHora, FASES, minutosValidos } from './tiempo'

const RAPIDOS = [15, 30, 60, 120]

/** Lo que os ha llevado, apuntado a mano, y a cuánto sale la hora. */
export function VuestroTiempo({ s }: { s: AdminRequest }) {
  const { data, isPending, isError, refetch } = useTime(s.id)
  const apuntar = useLogTime(s.id), borrar = useDeleteTime(s.id)
  const [abierto, setAbierto] = useState(false), [fase, setFase] = useState<FaseTiempo>('preparar'), [min, setMin] = useState('')
  const n = minutosValidos(min), total = data?.reduce((a, x) => a + x.minutos, 0) ?? 0
  const c = cuentas(s.answers, s), gratis = c.precio === 0, hora = euroHora(gratis ? c.tarifa : c.precio, total)
  const partes = (Object.keys(FASES) as FaseTiempo[]).map(f => ({ f, m: data?.reduce((a, x) => a + (x.fase === f ? x.minutos : 0), 0) ?? 0 })).filter(p => p.m)

  return (
    <Card>
      <h2 className="title-card">Vuestro tiempo</h2>
      {isPending ? <Skeleton className="mt-3 h-16 rounded-xl" /> : isError ? (
        // Un fallo no puede parecer «0 horas».
        <Notice tone="danger" className="mt-3" title="No se ha podido cargar"><button type="button" className="font-medium underline underline-offset-4" onClick={() => refetch()}>Reintentar</button></Notice>
      ) : (
        <>
          {total > 0 ? (
            <p className="mt-2">
              <span className="font-serif text-3xl font-medium tabular-nums">{duracion(total)}</span>
              {hora !== null && <span className="block text-sm text-muted-foreground">{gratis ? `Con vuestra tarifa saldría a ${euros(hora)} la hora` : `${s.status === 'entregada' ? 'Ha salido' : 'De momento sale'} a ${euros(hora)} la hora`}</span>}
            </p>
          ) : <p className="mt-1 text-sm text-muted-foreground">Apunta lo que os lleva a los dos, y verás a cuánto sale la hora.</p>}

          {partes.length > 0 && (
            <dl className="mt-4 space-y-2 border-t border-border pt-4 text-[0.9375rem] tabular-nums">
              {partes.map(({ f, m }) => <div key={f} className="flex justify-between gap-3"><dt className="text-muted-foreground">{FASES[f]}</dt><dd>{duracion(m)}</dd></div>)}
            </dl>
          )}

          {abierto ? (
            <form className="mt-4 space-y-4 border-t border-border pt-4" onSubmit={e => { e.preventDefault(); if (n !== null) apuntar.mutate({ p_fase: fase, p_minutos: n }, { onSuccess: () => { setMin(''); setAbierto(false) } }) }}>
              <div role="group" aria-label="En qué" className="flex flex-wrap gap-2">
                {(Object.keys(FASES) as FaseTiempo[]).map(f => <Chip key={f} selected={fase === f} onClick={() => setFase(f)}>{FASES[f]}</Chip>)}
              </div>
              <Field label="Minutos" error={min && n === null ? 'Un número entero, de 1 a 1440.' : undefined}><Input inputMode="numeric" value={min} onChange={e => setMin(e.target.value.trim())} /></Field>
              <div role="group" aria-label="Tiempos habituales" className="flex flex-wrap gap-2">
                {RAPIDOS.map(m => <Chip key={m} selected={n === m} onClick={() => setMin(String(m))}>{duracion(m)}</Chip>)}
              </div>
              <div className="flex gap-2">
                <Button type="submit" variant="primary" size="sm" disabled={n === null} loading={apuntar.isPending}>Guardar</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setAbierto(false)}>Cancelar</Button>
              </div>
            </form>
          ) : <Button variant="outline" size="sm" className="mt-4" onClick={() => setAbierto(true)}><Plus aria-hidden="true" />Apuntar tiempo</Button>}

          {data.length > 0 && (
            <details className="mt-4 border-t border-border pt-3 text-sm">
              <summary className="cursor-pointer py-1 font-medium">Ver lo apuntado ({data.length})</summary>
              <ul className="mt-1 divide-y divide-border">
                {data.map(x => (
                  <li key={x.id} className="flex items-center gap-2 py-1">
                    <span className="min-w-0 flex-1 tabular-nums">{duracion(x.minutos)} · {FASES[x.fase]}<span className="block text-muted-foreground">{formatDate(x.created_at, "d 'de' MMMM")}</span></span>
                    <IconButton label={`Borrar: ${duracion(x.minutos)}, ${FASES[x.fase]}`} variant="ghost" disabled={borrar.isPending} onClick={() => borrar.mutate(x.id)}><Trash2 aria-hidden="true" /></IconButton>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </Card>
  )
}
