import { useState } from 'react'
import { Footprints } from 'lucide-react'
import { Button, Card, Empty, Notice, Page, Section, Segmented, Skeleton, Stack } from '@/design'
import type { Embudo } from '@/lib/analytics/embudo'
import { useAdminAnalytics } from '@/lib/queries/admin'
import { cn } from '@/lib/utils'
import type { Paso } from '../../../supabase/functions/_shared/tripRequest'
import { VistaSolicitudes } from './AdminCalendario'

const VENTANAS = ['7', '30', '90'].map(d => ({ value: d, label: `${d} días` }))
/** Con menos visitas, una sola persona mueve los porcentajes y engañan. */
const POCAS = 20
const NOMBRE: Record<Paso, string> = {
  destino: 'Destino', salida: 'Desde dónde salen', fechas: 'Fechas', grupo: 'Quiénes van', alojamiento: 'Alojamiento',
  presupuesto: 'Presupuesto', ritmo: 'Ritmo', gustos: 'Gustos', comida: 'Comida y salud', contacto: 'Contacto',
}
const parte = (n: number, de: number) => de ? `${Math.round((n / de) * 100)} %` : '—'

/** Cuánta gente pasa de la portada a pedir un viaje, y en qué pregunta se queda el resto. */
export function AdminCaptacionPage() {
  const [dias, setDias] = useState(30)
  const { data, isPending, isError, error, refetch } = useAdminAnalytics(dias)
  const e = data?.embudo
  const sinDesplegar = (error as Error | null)?.message === 'ENDPOINT_NO_DESPLEGADO'

  return (
    <Page title="Captación" subtitle="De la portada a la solicitud, y dónde se queda la gente." width="wide" actions={<VistaSolicitudes vista="captacion" />}>
      <Segmented label="Periodo" value={String(dias)} onChange={v => setDias(Number(v))} options={VENTANAS} className="mb-8" />
      {isPending ? (
        <div className="space-y-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
      ) : isError || !e ? (
        // Un fallo no puede parecer «no entra nadie».
        <Notice
          tone={sinDesplegar ? 'warning' : 'danger'}
          title={sinDesplegar ? 'Aquí no se miden visitas' : 'No se han podido cargar las visitas'}
          action={<Button variant="outline" size="sm" onClick={() => refetch()}>Reintentar</Button>}
        >{sinDesplegar && 'En local es lo normal: solo se miden en la web publicada.'}</Notice>
      ) : !e.portada && !e.formulario ? (
        <Empty icon={Footprints} title="Todavía no hay visitas" description="Cuando alguien sin cuenta entre en la portada o en el formulario, verás aquí hasta dónde llega.">
          {e.conCuenta > 0 && <p className="text-sm text-muted-foreground">Hay {e.conCuenta} con la cuenta iniciada, que no {e.conCuenta === 1 ? 'cuenta' : 'cuentan'}.</p>}
        </Empty>
      ) : <Contenido e={e} truncado={data.truncado} />}
    </Page>
  )
}

function Contenido({ e, truncado }: { e: Embudo; truncado: boolean }) {
  const directas = e.formulario - e.portadaYFormulario
  // Cada fila: cuántos llegan y cuántos no pasan a la siguiente.
  const filas = [{ nombre: 'Abren el formulario', llegan: e.formulario }, ...e.pasos.map(p => ({ nombre: NOMBRE[p.paso], llegan: p.llegan }))]
    .map((f, i, a) => ({ ...f, dejan: f.llegan - (a[i + 1]?.llegan ?? e.enviadas) }))
  const peor = e.formulario >= POCAS ? Math.max(...filas.map(f => f.dejan)) : 0

  return (
    <Stack>
      {truncado && <Notice tone="warning" title="Hay demasiadas visitas para este periodo">Las cifras se quedan cortas. Elige menos días.</Notice>}
      <div className="grid gap-3 sm:grid-cols-3">
        <Cifra titulo="Ven la portada" n={e.portada} nota={`${parte(e.portadaYFormulario, e.portada)} abre el formulario`} />
        <Cifra titulo="Abren el formulario" n={e.formulario} nota={directas ? `${directas} sin pasar por la portada` : 'Desde la portada'} />
        <Cifra titulo="Envían la solicitud" n={e.enviadas} nota={`${parte(e.enviadas, e.formulario)} de quienes lo abren`} />
      </div>

      {e.formulario > 0 && (
        <Section title="Hasta dónde llegan">
          {e.formulario < POCAS && <Notice>Aún son pocas visitas para sacar conclusiones. A partir de {POCAS} formularios abiertos, aquí se marcará dónde se va más gente.</Notice>}
          <Card pad="none" className="overflow-hidden">
            <ol className="divide-y divide-border">
              {filas.map((f, i) => (
                <li key={f.nombre} className="px-4 py-3 sm:px-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{i > 0 && <span className="mr-2 tabular-nums text-muted-foreground">{i}</span>}{f.nombre}</span>
                    <span className="shrink-0 text-sm tabular-nums text-muted-foreground"><span className="text-base font-semibold text-foreground">{f.llegan}</span> · {parte(f.llegan, e.formulario)}</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary" aria-hidden="true"><div className="h-full rounded-full bg-primary" style={{ width: `${(f.llegan / e.formulario) * 100}%` }} /></div>
                  {f.dejan > 0 && (
                    <p className={cn('mt-1.5 text-sm', f.dejan === peor ? 'font-medium text-destructive' : 'text-muted-foreground')}>
                      {f.dejan} {f.dejan === 1 ? 'lo deja' : 'lo dejan'} aquí{f.dejan === peor && ': donde más gente se va'}
                    </p>
                  )}
                </li>
              ))}
              <li className="flex items-baseline justify-between gap-3 bg-primary-soft px-4 py-3 sm:px-5">
                <span className="font-semibold">La envían</span>
                <span className="text-sm tabular-nums"><span className="text-base font-semibold">{e.enviadas}</span> · {parte(e.enviadas, e.formulario)}</span>
              </li>
            </ol>
          </Card>
        </Section>
      )}

      <Section title="De dónde vienen">
        <Card pad="none" className="overflow-hidden">
          <ul className="divide-y divide-border">
            {e.origenes.map(o => (
              <li key={o.clave} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-4 py-3 sm:px-5">
                <span className="min-w-0 break-words font-medium">{o.clave === 'directo' ? 'Directo o por WhatsApp' : o.clave}</span>
                <span className="text-sm tabular-nums text-muted-foreground">{o.sesiones} {o.sesiones === 1 ? 'visita' : 'visitas'} · {o.formulario} {o.formulario === 1 ? 'abre' : 'abren'} · {o.enviadas} {o.enviadas === 1 ? 'envía' : 'envían'}</span>
              </li>
            ))}
          </ul>
        </Card>
        <p className="text-sm text-muted-foreground">Para distinguir de dónde llega cada uno, comparte la web con una etiqueta al final, por ejemplo <span className="break-all font-medium text-foreground">{location.origin}/?utm_source=instagram</span></p>
      </Section>

      <p className="text-xs text-muted-foreground">
        Cuenta visitas, no personas: quien vuelve otro día suma otra vez. No cuenta a quien tiene la cuenta iniciada{e.conCuenta > 0 && ` (${e.conCuenta} en este periodo)`}. Las solicitudes de verdad están en el listado, por si alguna visita no se pudo medir.
      </p>
    </Stack>
  )
}

const Cifra = ({ titulo, n, nota }: { titulo: string; n: number; nota: string }) => (
  <Card>
    <p className="text-sm text-muted-foreground">{titulo}</p>
    <p className="font-serif text-5xl font-medium tabular-nums tracking-tight">{n}</p>
    <p className="mt-1 text-sm">{nota}</p>
  </Card>
)
