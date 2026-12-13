import { Users } from 'lucide-react'
import { Chip } from '@/design'
import { cn } from '@/lib/utils'
import { groupLabel, isForEveryone, participantsOf, travelerInitials } from '@/lib/groups'
import type { Traveler } from '@/types/database'
import { travelerTone } from './whoTone'

interface WhoDotsProps {
  ids: readonly string[]
  travelers: Traveler[]
  size?: 'xs' | 'sm'
  className?: string
}

/** Los círculos con la inicial de quienes van, montados uno sobre otro. */
export function WhoDots({ ids, travelers, size = 'sm', className }: WhoDotsProps) {
  const initials = travelerInitials(travelers)
  const shown = travelers.filter(t => ids.includes(t.id))
  if (!shown.length) return null
  return (
    <span className={cn('inline-flex shrink-0 items-center', size === 'xs' ? '-space-x-1' : '-space-x-1.5', className)} aria-hidden="true">
      {shown.map(t => (
        <span
          key={t.id} data-tone={travelerTone(travelers, t.id)}
          // Base opaca debajo del tono, para que al solaparse no se transparenten.
          className={cn('grid place-items-center rounded-full bg-background ring-2 ring-background', size === 'xs' ? 'size-5' : 'size-6')}
        >
          <span className={cn('grid size-full place-items-center rounded-full bg-tone-soft font-semibold leading-none text-tone', size === 'xs' ? 'text-[0.625rem]' : 'text-2xs')}>
            {initials.get(t.id)}
          </span>
        </span>
      ))}
    </span>
  )
}

/** «(M)(A) Mikel y Alex»: quién va, con sus círculos. No pinta nada si van todos. */
export function WhoTag({ marked, travelers, className }: { marked: readonly string[] | null | undefined; travelers: Traveler[]; className?: string }) {
  const all = travelers.map(t => t.id)
  if (isForEveryone(marked, all)) return null
  const ids = participantsOf(marked, all)
  return (
    <span className={cn('inline-flex min-w-0 items-center gap-1.5', className)}>
      <WhoDots ids={ids} travelers={travelers} size="xs" />
      <span className="truncate">{groupLabel(ids, travelers)}</span>
    </span>
  )
}

interface WhoPickerProps {
  /** Ids marcados; vacío = todos. */
  value: string[]
  onChange: (ids: string[]) => void
  travelers: Traveler[]
}

/** «¿Quién va?»: todos, o los que se elijan. */
export function WhoPicker({ value, onChange, travelers }: WhoPickerProps) {
  const all = travelers.map(t => t.id)
  const everyone = isForEveryone(value, all)
  const toggle = (id: string) => {
    // Desde «todos», tocar a alguien es quedarse solo con esa persona.
    const next = everyone ? [id] : value.includes(id) ? value.filter(v => v !== id) : [...value, id]
    // Marcarlos a todos, o a ninguno, es lo mismo que «todos».
    onChange(next.length === 0 || next.length === all.length ? [] : all.filter(a => next.includes(a)))
  }
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Quién va">
      <Chip icon={Users} selected={everyone} onClick={() => onChange([])}>Todos</Chip>
      {travelers.map(t => (
        <Chip key={t.id} selected={!everyone && value.includes(t.id)} onClick={() => toggle(t.id)}>{t.name}</Chip>
      ))}
    </div>
  )
}
