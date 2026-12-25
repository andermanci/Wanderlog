import type { ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { partir, type Aviso, type Clave, type Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import { avisoSencillo } from './avisoSencillo'

type Linea = Pick<Clave, 'titulo' | 'detalle'>

/** Una frase por línea. Lo demás se abre al tocarla. */
export function Lineas({ xs }: { xs: Linea[] }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-2xl bg-card shadow-card">
      {xs.map((x, i) => (
        <li key={i} className="break-words text-[0.9375rem]">
          {x.detalle ? (
            <details className="group">
              <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3 px-4 py-3 font-medium leading-snug [&::-webkit-details-marker]:hidden">
                <span className="min-w-0 flex-1">{x.titulo}</span>
                <ChevronDown className="size-4.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="px-4 pb-4 leading-relaxed text-muted-foreground">{x.detalle}</p>
            </details>
          ) : <p className="flex min-h-13 items-center px-4 py-3 font-medium leading-snug">{x.titulo}</p>}
        </li>
      ))}
    </ul>
  )
}

const Grupo = ({ titulo, children }: { titulo: string; children: ReactNode }) => <section><h2 className="title-section mb-3">{titulo}</h2>{children}</section>

export const Dudas = ({ xs }: { xs: string[] }) => <Lineas xs={xs.map(partir)} />

export function Claves({ p, graves }: { p: Propuesta; graves: Aviso[] }) {
  const de = (t: Clave['tipo']) => p.claves.filter(c => c.tipo === t), ojo = de('ojo'), antes = de('antes'), plan = de('plan')
  const revisar: Linea[] = graves.map(avisoSencillo)
  if (graves.length && p.motivo_avisos) revisar.push({ titulo: 'Por qué Claude lo deja así', detalle: p.motivo_avisos })
  return (
    <div className="space-y-7">
      {revisar.length > 0 && <Grupo titulo="Para revisar"><Lineas xs={revisar} /></Grupo>}
      {ojo.length > 0 && <Grupo titulo="Puede cambiar el viaje"><Lineas xs={ojo} /></Grupo>}
      {antes.length > 0 && <Grupo titulo="Antes de viajar"><Lineas xs={antes} /></Grupo>}
      {plan.length > 0 && (revisar.length + ojo.length + antes.length > 0 ? (
        <details className="group/plan">
          <summary className="flex min-h-13 cursor-pointer list-none items-center gap-3 rounded-2xl bg-card px-4 py-3 shadow-card [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1"><span className="title-section block">Por qué el viaje es así</span><span className="text-sm text-muted-foreground">{plan.length === 1 ? 'Un detalle' : `${plan.length} detalles`}, por si tienes curiosidad</span></span>
            <ChevronDown className="size-4.5 shrink-0 text-muted-foreground transition-transform group-open/plan:rotate-180" aria-hidden="true" />
          </summary>
          <div className="mt-3"><Lineas xs={plan} /></div>
        </details>
      ) : <Grupo titulo="Por qué el viaje es así"><Lineas xs={plan} /></Grupo>)}
    </div>
  )
}
