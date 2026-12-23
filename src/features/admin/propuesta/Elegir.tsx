import { useId, useState } from 'react'
import { ExternalLink, MessageSquare, RotateCcw, Users, X } from 'lucide-react'
import { Badge, Button, Textarea } from '@/design'
import { cn } from '@/lib/utils'
import { elegida, QUITAR, type Eleccion, type Marcas, type Opcion } from '../../../../supabase/functions/_shared/propuesta'
import { diferencia, euros } from './formato'

export type Marcar = (cambio: (m: Marcas) => Partial<Marcas>) => void
const sin = (r: Record<string, string>, k: string) => Object.fromEntries(Object.entries(r).filter(([x]) => x !== k))

/** Un comentario para Claude sobre una cosa concreta. Se abre al tocarlo o si ya hay algo escrito. */
export function Nota({ id, de, rotulo, m, marcar, children }: { id: string; de: string; rotulo?: string; m: Marcas; marcar: Marcar; children?: React.ReactNode }) {
  const [abierta, setAbierta] = useState(false)
  const valor = m.notas[id] ?? ''
  const ver = abierta || !!valor
  return (
    <div className="mt-2">
      <div className="-ml-2 flex flex-wrap gap-1">
        {!ver && <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setAbierta(true)}><MessageSquare aria-hidden="true" />{rotulo ?? <>Comentar<span className="sr-only"> {de}</span></>}</Button>}
        {children}
      </div>
      {ver && (
        <Textarea
          rows={2} maxLength={1000} autoFocus={abierta && !valor} aria-label={`Comentario sobre ${de}`} placeholder="Qué cambiarías, o qué tiene que mirar Claude"
          value={valor} onChange={e => { const t = e.target.value; setAbierta(true); marcar(x => ({ notas: t ? { ...x.notas, [id]: t } : sin(x.notas, id) })) }}
        />
      )}
    </div>
  )
}

/** Lo que se cuenta de una opción. */
function Detalle({ o, base }: { o: Opcion; base: Opcion }) {
  return (
    <span className="block min-w-0 flex-1">
      <span className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="min-w-0 break-words font-medium">{o.titulo}</span>
        {o.precio !== null && (
          <span className="shrink-0 text-sm font-medium tabular-nums">
            {euros(o.precio)}
            {o !== base && base.precio !== null && o.precio !== base.precio && <span className="ml-1.5 font-normal text-muted-foreground">({diferencia(o.precio - base.precio)})</span>}
          </span>
        )}
      </span>
      {o.en_vez_de && <Badge tone="success" icon={Users} className="mt-1 h-auto max-w-full whitespace-normal py-0.5">Menos gente que en {o.en_vez_de}</Badge>}
      {o.detalle && <span className="mt-0.5 block whitespace-pre-line break-words text-sm text-muted-foreground">{o.detalle}</span>}
      {o.porque && <span className="mt-1 block break-words text-sm">{o.porque}</span>}
      {o.gente && <span className="mt-1 flex gap-1.5 text-sm text-muted-foreground"><Users className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span className="min-w-0"><span className="sr-only">Gente: </span>{o.gente}</span></span>}
    </span>
  )
}

const Enlace = ({ o, className }: { o: Opcion; className?: string }) => o.enlace && (
  <a href={o.enlace} target="_blank" rel="noreferrer" className={cn('inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-accent-foreground hover:underline', className)}>
    <ExternalLink className="size-4" aria-hidden="true" />Ver<span className="sr-only"> {o.titulo}</span> en su web
  </a>
)

/** Elegir entre las opciones de un hueco, quitarlo o comentarlo. Sin tocar nada vale la primera. */
export function Elegir({ e, nombre, m, marcar, quitable }: { e: Eleccion; nombre: string; m: Marcas; marcar: Marcar; quitable?: boolean }) {
  const grupo = useId()
  const actual = elegida(e, m), base = e.opciones[0]
  const poner = (id: string) => marcar(x => ({ elige: id === base.id ? sin(x.elige, e.id) : { ...x.elige, [e.id]: id } }))

  if (!actual) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 text-muted-foreground"><span className="sr-only">Quitado: </span><s>{base.titulo}</s></p>
        <Button variant="outline" size="sm" onClick={() => poner(base.id)}><RotateCcw aria-hidden="true" />Recuperar</Button>
      </div>
    )
  }
  return (
    <div className="min-w-0">
      {e.opciones.length === 1 ? <><Detalle o={base} base={base} /><Enlace o={base} /></> : (
        <fieldset className="space-y-2">
          <legend className="sr-only">Elige: {nombre}</legend>
          {e.opciones.map(o => {
            const activa = o === actual
            return (
              <div key={o.id} className={cn('rounded-xl border transition-colors', activa ? 'border-primary bg-primary-soft/40' : 'border-border hover:border-border-strong')}>
                <label className="flex cursor-pointer gap-3 p-3 has-focus-visible:rounded-xl has-focus-visible:outline-2 has-focus-visible:outline-ring">
                  <input type="radio" name={grupo} checked={activa} onChange={() => poner(o.id)} className="mt-0.5 size-5 shrink-0 accent-primary focus-visible:outline-none" />
                  <span className="min-w-0 flex-1">
                    {o === base && <span className="eyebrow mb-0.5 block">Recomendada</span>}
                    <Detalle o={o} base={base} />
                  </span>
                </label>
                <Enlace o={o} className="-mt-1 mb-1 ml-11" />
              </div>
            )
          })}
        </fieldset>
      )}
      <Nota id={e.id} de={nombre} m={m} marcar={marcar}>
        {quitable && <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => poner(QUITAR)}><X aria-hidden="true" />Quitar<span className="sr-only"> {base.titulo}</span></Button>}
      </Nota>
    </div>
  )
}
