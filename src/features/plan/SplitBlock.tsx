import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, GitFork, GitMerge, Plus, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { groupLabel, type Branch } from '@/lib/groups'
import type { Traveler } from '@/types/database'
import { TimelineGap } from './ActivityCard'
import { TIMELINE_GRID } from './timeline'
import { WhoDots } from './Who'
import { travelerTone } from './whoTone'

interface SplitBlockProps<T> {
  branches: Branch<T>[]
  /** Quien no tiene nada en este rato. */
  free: string[]
  travelers: Traveler[]
  /** La parada común de la que salen (para el primer trayecto de cada rama). */
  before: T | undefined
  /** La parada común donde se vuelven a juntar. */
  after: T | undefined
  idOf: (item: T) => string
  titleOf: (item: T) => string | undefined
  /** Hora «HH:MM» de la parada, si la tiene. */
  timeOf: (item: T) => string | null
  renderCard: (item: T) => ReactNode
  /** El conector de trayecto entre dos paradas (o null si no hay tramo). */
  connector: (from: T, to: T, label?: string) => ReactNode
  /** «Ver como»: la rama de esta persona se ve entera; las demás, resumidas. */
  viewAs: string | null
  /** Editando: enlace para añadir algo a una rama (recibe los viajeros de la rama). */
  addHref?: (travelerIds: string[]) => string
}

// El raíl del día, repintado del color del grupo mientras dura su rama. Va en
// el mismo sitio que el raíl gris (las variables --tl-* las hereda del día).
const BRANCH_RAIL = 'relative before:absolute before:inset-y-0 before:left-[calc(var(--tl-time)+var(--tl-rail)/2-1px)] before:w-[3px] before:rounded-full before:bg-tone'

/** Hito sobre el raíl: «Nos separamos» / «Nos juntamos». */
function Marker({ icon: Icon, children, iconClass }: { icon: LucideIcon; children: ReactNode; iconClass?: string }) {
  return (
    <div className={cn(TIMELINE_GRID, 'items-center py-2')}>
      <span />
      <span className="flex justify-center">
        <span className="grid size-7 place-items-center rounded-full border border-border-strong bg-background text-muted-foreground ring-4 ring-background">
          <Icon className={cn('size-3.5', iconClass)} aria-hidden="true" />
        </span>
      </span>
      <p className="eyebrow min-w-0">{children}</p>
    </div>
  )
}

/** Cabecera de una rama: un nodo del color del grupo sobre el raíl y, al lado, quiénes son. */
function BranchHeader({ ids, travelers, label, children }: { ids: string[]; travelers: Traveler[]; label: string; children?: ReactNode }) {
  return (
    <div className={cn(TIMELINE_GRID, 'items-center pb-1 pt-2')}>
      <span />
      <span className="flex justify-center">
        <span className="block size-3.5 rounded-full bg-tone ring-4 ring-background" />
      </span>
      <div className="flex min-w-0 items-center gap-2">
        <h3 className="inline-flex h-8 min-w-0 items-center gap-2 rounded-full bg-tone-soft pl-1.5 pr-3 text-sm font-semibold">
          <WhoDots ids={ids} travelers={travelers} size="xs" />
          <span className="truncate">{label}</span>
        </h3>
        {children}
      </div>
    </div>
  )
}

/**
 * Un rato en que el grupo va separado. Sigue en la MISMA línea de tiempo del
 * día y al mismo ancho: entre «Nos separamos» y «Nos juntamos» van las ramas
 * una tras otra, cada una con su cabecera y el raíl de su color.
 */
export function SplitBlock<T>({
  branches, free, travelers, before, after, idOf, titleOf, timeOf, renderCard, connector, viewAs, addHref,
}: SplitBlockProps<T>) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const meet = after ? timeOf(after) : null
  const addLink = (ids: string[], text: string) => addHref && (
    <TimelineGap>
      <Link to={addHref(ids)} className="-ml-2 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground">
        <Plus className="size-4" aria-hidden="true" /> {text}
      </Link>
    </TimelineGap>
  )
  return (
    <>
      <Marker icon={GitFork} iconClass="rotate-180">Nos separamos</Marker>

      {branches.map((b, i) => {
        const label = groupLabel(b.travelerIds, travelers)
        const mine = !viewAs || b.travelerIds.includes(viewAs)
        const open = mine || expanded.has(i)
        const first = b.items[0], last = b.items[b.items.length - 1]
        return (
          <section key={b.travelerIds.join('+')} aria-label={label} data-tone={travelerTone(travelers, b.travelerIds[0])} className={cn(BRANCH_RAIL, 'pb-2', !mine && !open && 'before:opacity-40')}>
            <BranchHeader ids={b.travelerIds} travelers={travelers} label={label}>
              {!mine && (
                <button
                  type="button" aria-expanded={open}
                  onClick={() => setExpanded(prev => { const n = new Set(prev); if (n.has(i)) n.delete(i); else n.add(i); return n })}
                  className="flex h-8 shrink-0 items-center gap-1 rounded-full px-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  {open ? 'Plegar' : 'Ver'} <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
                </button>
              )}
            </BranchHeader>
            {open ? (
              // Cada fila restablece su tono (la tarjeta lleva el de su tipo); el raíl conserva el del grupo.
              <>
                {before && connector(before, first, `Desde ${titleOf(before) ?? 'la parada anterior'}`)}
                {b.items.flatMap((it, k) => {
                  const next = b.items[k + 1]
                  return next
                    ? [<div key={idOf(it)}>{renderCard(it)}</div>, <div key={`c-${idOf(it)}`}>{connector(it, next)}</div>]
                    : [<div key={idOf(it)}>{renderCard(it)}</div>]
                })}
                {after && connector(last, after, `Hasta ${titleOf(after) ?? 'el punto de encuentro'}`)}
                {addLink(b.travelerIds, `Añadir para ${label}`)}
              </>
            ) : (
              // La otra rama, en una línea: qué hacen mientras tanto.
              <TimelineGap>
                <p className="text-sm text-muted-foreground">Mientras tanto: {b.items.map(it => titleOf(it)).filter(Boolean).join(' · ')}</p>
              </TimelineGap>
            )}
          </section>
        )
      })}

      {free.length > 0 && (
        <section aria-label={`${groupLabel(free, travelers)}: tiempo libre`} data-tone={travelerTone(travelers, free[0])} className={cn(BRANCH_RAIL, 'pb-2 before:opacity-40')}>
          <BranchHeader ids={free} travelers={travelers} label={groupLabel(free, travelers)} />
          <TimelineGap>
            <p className="text-sm text-muted-foreground">Tiempo libre: todavía no hay nada planeado para este rato.</p>
          </TimelineGap>
          {before && after && connector(before, after, `Directos a ${titleOf(after) ?? 'el punto de encuentro'}`)}
          {addLink(free, `Añadir un plan para ${groupLabel(free, travelers)}`)}
        </section>
      )}

      {after && <Marker icon={GitMerge}>Nos juntamos{meet ? ` · ${meet}` : ''} en {titleOf(after)}</Marker>}
    </>
  )
}
