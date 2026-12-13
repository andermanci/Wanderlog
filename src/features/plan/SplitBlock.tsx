import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Coffee, GitFork, GitMerge, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { groupLabel, type Branch } from '@/lib/groups'
import type { Traveler } from '@/types/database'
import { TimelineGap } from './ActivityCard'
import { TIMELINE } from './timeline'
import { WhoDots } from './Who'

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

/**
 * Un rato en que el grupo va separado: una mini línea de tiempo por grupo, una
 * debajo de otra, entre «Nos separamos» y «Nos juntamos».
 */
export function SplitBlock<T>({
  branches, free, travelers, before, after, idOf, titleOf, timeOf, renderCard, connector, viewAs, addHref,
}: SplitBlockProps<T>) {
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const meet = after ? timeOf(after) : null
  return (
    <div className="my-2 rounded-3xl border border-dashed border-border-strong bg-sunken/60 px-2 py-3 md:px-3">
      <p className="eyebrow flex items-center gap-1.5 px-2 pb-1">
        <GitFork className="size-3.5 rotate-180" aria-hidden="true" /> Nos separamos
      </p>

      <div className="space-y-3">
        {branches.map((b, i) => {
          const label = groupLabel(b.travelerIds, travelers)
          const mine = !viewAs || b.travelerIds.includes(viewAs)
          const open = mine || expanded.has(i)
          const first = b.items[0], last = b.items[b.items.length - 1]
          return (
            <section key={b.travelerIds.join('+')} aria-label={label} className={cn('rounded-2xl bg-background px-2 pb-2 pt-2.5 shadow-card md:px-3', !mine && 'opacity-80')}>
              <header className="flex items-center gap-2 px-1">
                <WhoDots ids={b.travelerIds} travelers={travelers} />
                <h3 className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold">{label}</h3>
                {!mine && (
                  <button
                    type="button" aria-expanded={open}
                    onClick={() => setExpanded(prev => { const n = new Set(prev); if (n.has(i)) n.delete(i); else n.add(i); return n })}
                    className="flex h-8 items-center gap-1 rounded-full px-2 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                  >
                    {open ? 'Plegar' : 'Ver'} <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
                  </button>
                )}
              </header>
              {open ? (
                <div className={cn(TIMELINE, 'mt-1')}>
                  {before && connector(before, first, `Desde ${titleOf(before) ?? 'la parada anterior'}`)}
                  {b.items.flatMap((it, k) => {
                    const next = b.items[k + 1]
                    return next
                      ? [<div key={idOf(it)}>{renderCard(it)}</div>, <div key={`c-${idOf(it)}`}>{connector(it, next)}</div>]
                      : [<div key={idOf(it)}>{renderCard(it)}</div>]
                  })}
                  {after && connector(last, after, `Hasta ${titleOf(after) ?? 'el punto de encuentro'}`)}
                  {addHref && (
                    <TimelineGap>
                      <Link to={addHref(b.travelerIds)} className="mt-1 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground">
                        <Plus className="size-4" aria-hidden="true" /> Añadir para {label}
                      </Link>
                    </TimelineGap>
                  )}
                </div>
              ) : (
                // La otra rama, en una línea: qué hacen mientras tanto.
                <p className="mt-1 px-1 text-sm text-muted-foreground">
                  Mientras tanto: {b.items.map(it => titleOf(it)).filter(Boolean).join(' · ')}
                </p>
              )}
            </section>
          )
        })}

        {free.length > 0 && (
          <section aria-label={`${groupLabel(free, travelers)}: tiempo libre`} className="rounded-2xl bg-background px-2 pb-2 pt-2.5 shadow-card md:px-3">
            <header className="flex items-center gap-2 px-1">
              <WhoDots ids={free} travelers={travelers} />
              <h3 className="min-w-0 flex-1 truncate text-[0.9375rem] font-semibold">{groupLabel(free, travelers)}</h3>
            </header>
            <p className="mt-1 flex items-center gap-1.5 px-1 text-sm text-muted-foreground">
              <Coffee className="size-4 shrink-0" aria-hidden="true" /> Tiempo libre: todavía no hay nada planeado para este rato.
            </p>
            {(before && after) || addHref ? (
              <div className={cn(TIMELINE, 'mt-1 before:hidden')}>
                {before && after && connector(before, after, `Directos a ${titleOf(after) ?? 'el punto de encuentro'}`)}
                {addHref && (
                  <TimelineGap>
                    <Link to={addHref(free)} className="mt-1 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground">
                      <Plus className="size-4" aria-hidden="true" /> Añadir un plan para {groupLabel(free, travelers)}
                    </Link>
                  </TimelineGap>
                )}
              </div>
            ) : null}
          </section>
        )}
      </div>

      {after && (
        <p className="eyebrow flex items-center gap-1.5 px-2 pt-3">
          <GitMerge className="size-3.5" aria-hidden="true" /> Nos juntamos{meet ? ` · ${meet}` : ''} en {titleOf(after)}
        </p>
      )}
    </div>
  )
}
