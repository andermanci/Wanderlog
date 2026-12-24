import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink } from 'lucide-react'
import { Button, Card, Field, Input, Notice, Page } from '@/design'
import { useGuardarTarifa, useTarifa } from '@/lib/queries/tarifa'
import { precioViaje, TOPES, type Tarifa } from '../../../supabase/functions/_shared/tarifa'
import { TablaSkeleton } from './piezas'
import { euros } from './propuesta/formato'

const CAMPOS: { id: keyof Tarifa; label: string; hint: string }[] = [
  { id: 'porDia', label: 'Por día de viaje, en euros', hint: 'Para todo el grupo.' },
  { id: 'minimo', label: 'Mínimo por viaje, en euros', hint: 'Lo que se cobra aunque sea una escapada corta.' },
  { id: 'personas', label: 'Personas incluidas', hint: 'Hasta cuántas entran en el precio por día.' },
  { id: 'personaExtra', label: 'Por cada persona de más, en euros al día', hint: 'Con 0, el precio no depende de cuántas sean.' },
]
const EJEMPLOS = [[3, 2], [7, 4], [10, 6], [15, 2]]

export function AdminPreciosPage() {
  const { data, isLoading, refetch } = useTarifa()
  return (
    <Page title="Precios" subtitle="Lo que cobráis por preparar un viaje. Es lo que se ve en la portada." width="wide">
      {data ? <Formulario actual={data} /> : isLoading ? <TablaSkeleton />
        : <Notice tone="danger" title="No se ha podido cargar la tarifa" action={<Button variant="outline" size="sm" onClick={() => refetch()}>Reintentar</Button>} />}
    </Page>
  )
}

function Formulario({ actual }: { actual: Tarifa }) {
  const guardar = useGuardarTarifa()
  // Solo lo tocado: el resto sigue a lo guardado.
  const [x, setX] = useState<Partial<Record<keyof Tarifa, string>>>({})
  const texto = (k: keyof Tarifa) => x[k] ?? String(actual[k])
  const vale = (k: keyof Tarifa) => /^\d{1,5}$/.test(texto(k)) && Number(texto(k)) >= TOPES[k][0] && Number(texto(k)) <= TOPES[k][1]
  const bien = CAMPOS.every(c => vale(c.id)), cambia = CAMPOS.some(c => texto(c.id) !== String(actual[c.id]))
  const nueva = bien ? Object.fromEntries(CAMPOS.map(c => [c.id, Number(texto(c.id))])) as unknown as Tarifa : null

  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <Card asChild>
        <form className="space-y-5" onSubmit={e => { e.preventDefault(); if (nueva && cambia) guardar.mutate(nueva, { onSuccess: () => setX({}) }) }}>
          {CAMPOS.map(c => (
            <Field key={c.id} label={c.label} hint={c.hint} error={vale(c.id) ? undefined : `Un número entero, de ${TOPES[c.id][0]} a ${TOPES[c.id][1]}.`}>
              <Input inputMode="numeric" value={texto(c.id)} onChange={e => setX({ ...x, [c.id]: e.target.value.trim() })} />
            </Field>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" disabled={!nueva || !cambia} loading={guardar.isPending}>Guardar</Button>
            {cambia && <Button type="button" variant="ghost" onClick={() => setX({})}>Descartar cambios</Button>}
          </div>
        </form>
      </Card>
      <div className="space-y-5">
        <Card>
          <h2 className="title-card">Cómo queda</h2>
          <dl className="mt-2 divide-y divide-border" aria-live="polite">
            {EJEMPLOS.map(([dias, personas]) => {
              const antes = precioViaje(dias, personas, actual), ahora = nueva ? precioViaje(dias, personas, nueva) : null
              return (
                <div key={dias} className="flex items-baseline justify-between gap-3 py-3">
                  <dt className="text-muted-foreground">{dias} días, {personas} personas</dt>
                  <dd className="whitespace-nowrap tabular-nums">
                    {ahora !== null && ahora !== antes && <s className="mr-2 text-sm text-muted-foreground"><span className="sr-only">Antes: </span>{euros(antes)}</s>}
                    <span className="font-serif text-xl font-medium">{ahora === null ? '—' : euros(ahora)}</span>
                  </dd>
                </div>
              )
            })}
          </dl>
        </Card>
        <Notice tone="info" title="Se aplica a las solicitudes nuevas">
          Las que ya habéis recibido mantienen la tarifa del día en que llegaron. Para cambiar el precio de una, hazlo en su ficha.
        </Notice>
        <Button asChild variant="outline" size="sm"><Link to="/#precio" target="_blank"><ExternalLink aria-hidden="true" />Ver en la portada</Link></Button>
      </div>
    </div>
  )
}
