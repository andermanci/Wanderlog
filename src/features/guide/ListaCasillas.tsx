import { Children, createContext, use, useId, useState, type ReactNode } from 'react'
import type { Element } from 'hast'
import { Checkbox } from '@/design'
import { cn } from '@/lib/utils'

// Lo marcado se queda en este dispositivo: es una ayuda personal, la puede usar
// quien solo ve el viaje y funciona sin conexión.
type Marcas = Record<string, boolean>
const Contexto = createContext<{ marcas: Marcas; marcar: (clave: string, v: boolean) => void }>({ marcas: {}, marcar: () => {} })

function leer(donde: string): Marcas {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(donde) ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? v as Marcas : {}
  } catch { return {} }
}

export function CasillasProvider({ donde, children }: { donde: string; children: ReactNode }) {
  const [marcas, setMarcas] = useState(() => leer(donde))
  function marcar(clave: string, v: boolean) {
    const nuevas = { ...marcas, [clave]: v }
    setMarcas(nuevas)
    try { localStorage.setItem(donde, JSON.stringify(nuevas)) } catch { /* modo privado: dura lo que la página */ }
  }
  return <Contexto value={{ marcas, marcar }}>{children}</Contexto>
}

const claveDe = (n: Element) => String(n.properties.dataClave)
const estaMarcada = (n: Element, marcas: Marcas) => marcas[claveDe(n)] ?? n.properties.dataMarcada === true

export function ListaCasillas({ node, children }: { node: Element; children: ReactNode }) {
  const { marcas } = use(Contexto)
  const puntos = node.children.filter((n): n is Element => n.type === 'element' && n.properties.dataClave !== undefined)
  const hechas = puntos.filter(n => estaMarcada(n, marcas)).length
  const listo = hechas === puntos.length
  return (
    <div className="my-5 overflow-hidden rounded-2xl border border-border bg-card first:mt-0 last:mb-0">
      <div className="flex items-center gap-3 px-4 pb-3 pt-3.5 md:px-5">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
          <div className={cn('h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none', listo ? 'bg-success' : 'bg-primary')} style={{ width: `${hechas / puntos.length * 100}%` }} />
        </div>
        <p role="status" className="shrink-0 text-sm font-medium tabular-nums text-muted-foreground">{listo ? 'Todo listo' : `${hechas} de ${puntos.length}`}</p>
      </div>
      <ul className="divide-y divide-border border-t border-border [&>li:not(:has([role=checkbox]))]:px-4 [&>li:not(:has([role=checkbox]))]:py-3 md:[&>li:not(:has([role=checkbox]))]:px-5">{children}</ul>
    </div>
  )
}

export function Casilla({ node, children }: { node: Element; children: ReactNode }) {
  const { marcas, marcar } = use(Contexto)
  const id = useId()
  const marcada = estaMarcada(node, marcas)
  const [que, detalle, ...resto] = Children.toArray(children)
  const hayDetalle = node.children[1]?.type === 'element' && node.children[1].children.length > 0
  return (
    <li>
      <div className="flex items-start pl-4 md:pl-5">
        <Checkbox round id={id} checked={marcada} onCheckedChange={v => marcar(claveDe(node), v)} className="mt-3.5 size-7" />
        <label htmlFor={id} className="min-h-14 min-w-0 flex-1 cursor-pointer break-words py-3.5 pl-3.5 pr-4 md:pr-5">
          <span className={cn('block pt-0.5 font-medium leading-snug', marcada ? 'text-muted-foreground line-through' : 'text-foreground')}>{que}</span>
          {hayDetalle && <span className="mt-1 block text-[0.9375rem] leading-relaxed text-muted-foreground">{detalle}</span>}
        </label>
      </div>
      {resto.length > 0 && <div className="pb-3.5 pl-[3.625rem] pr-4 text-[0.9375rem]">{resto}</div>}
    </li>
  )
}
