// Cuando el grupo se separa.
//
// Cada actividad dice quién va (`traveler_ids`; vacío = todos). De ahí sale
// todo lo demás con una sola idea: EL RECORRIDO DE CADA PERSONA es la lista del
// día filtrada a lo que ella hace. Los trayectos son los pares consecutivos de
// cada recorrido; dos cosas se solapan solo si alguien va a las dos; y el día se
// pinta en tramos comunes y tramos separados con una rama por grupo.
//
// PURO: sin red y sin React. Genérico sobre el tipo de fila (`who` saca los
// viajeros), porque lo usan las actividades, las filas del día (que envuelven
// hoteles) y las fotos de las versiones.
//
// Sin viajeros dados de alta, o sin nada marcado, hay un único recorrido: el
// comportamiento de siempre, sin ningún cambio.

import type { Traveler } from '@/types/database'

type Who<T> = (item: T) => readonly string[] | null | undefined

/** Quién va de verdad: los marcados que siguen existiendo, o todos si no queda ninguno. */
export function participantsOf(marked: readonly string[] | null | undefined, travelerIds: readonly string[]): string[] {
  if (!marked?.length) return [...travelerIds]
  const valid = travelerIds.filter(id => marked.includes(id))
  // Solo quedaban viajeros borrados: no se queda sin nadie, vuelve a ser de todos.
  return valid.length ? valid : [...travelerIds]
}

/** ¿Va todo el grupo? (También cuando no hay viajeros con los que separarse.) */
export function isForEveryone(marked: readonly string[] | null | undefined, travelerIds: readonly string[]): boolean {
  return travelerIds.length < 2 || participantsOf(marked, travelerIds).length === travelerIds.length
}

export interface DayPath<T> {
  /** Quienes hacen exactamente este recorrido. Vacío si el viaje no tiene viajeros. */
  travelerIds: string[]
  items: T[]
}

/**
 * Los recorridos distintos del día: las personas con el mismo recorrido van
 * juntas. Un día sin separaciones devuelve uno solo, con todo.
 */
export function pathsForDay<T>(items: T[], travelerIds: readonly string[], who: Who<T>): DayPath<T>[] {
  if (travelerIds.length < 2 || items.every(it => isForEveryone(who(it), travelerIds))) {
    return [{ travelerIds: [...travelerIds], items }]
  }
  const paths: (DayPath<T> & { key: string })[] = []
  for (const t of travelerIds) {
    const own = items.map((it, i) => ({ it, i })).filter(({ it }) => participantsOf(who(it), travelerIds).includes(t))
    const key = own.map(x => x.i).join(',')
    const same = paths.find(p => p.key === key)
    if (same) same.travelerIds.push(t)
    else paths.push({ key, travelerIds: [t], items: own.map(x => x.it) })
  }
  return paths.map(({ travelerIds: ids, items: its }) => ({ travelerIds: ids, items: its }))
}

/**
 * Los trayectos del día: cada par de paradas que ALGUIEN hace seguidas. Sin
 * separaciones son los consecutivos de la lista; con ellas, tras el punto
 * donde el grupo se parte sale un trayecto hacia cada rama, y al juntarse
 * llega uno desde cada una.
 */
export function legPairsForDay<T>(items: T[], travelerIds: readonly string[], who: Who<T>): [T, T][] {
  const index = new Map(items.map((it, i) => [it, i]))
  const seen = new Set<string>()
  const pairs: [T, T][] = []
  for (const path of pathsForDay(items, travelerIds, who)) {
    for (let i = 0; i < path.items.length - 1; i++) {
      const key = `${index.get(path.items[i])}>${index.get(path.items[i + 1])}`
      if (seen.has(key)) continue
      seen.add(key)
      pairs.push([path.items[i], path.items[i + 1]])
    }
  }
  // En el orden del día: por la parada a la que se llega y, a igualdad, por la de salida.
  return pairs.sort((a, b) => (index.get(a[1])! - index.get(b[1])!) || (index.get(a[0])! - index.get(b[0])!))
}

export interface Branch<T> { travelerIds: string[]; items: T[] }
export type DaySegment<T> =
  | { kind: 'common'; items: T[] }
  | {
    kind: 'split'
    /** Una rama por grupo, en el orden en que empieza cada una. */
    branches: Branch<T>[]
    /** Quien no tiene nada en este tramo: tiempo libre. */
    free: string[]
  }

/** El día en tramos: lo que se hace juntos y los ratos en que el grupo se separa. */
export function segmentsForDay<T>(items: T[], travelerIds: readonly string[], who: Who<T>): DaySegment<T>[] {
  const segments: DaySegment<T>[] = []
  let run: T[] = []
  const closeRun = () => {
    if (!run.length) return
    const branches: (Branch<T> & { key: string; first: number })[] = []
    const free: string[] = []
    for (const t of travelerIds) {
      const own = run.map((it, i) => ({ it, i })).filter(({ it }) => participantsOf(who(it), travelerIds).includes(t))
      if (!own.length) { free.push(t); continue }
      const key = own.map(x => x.i).join(',')
      const same = branches.find(b => b.key === key)
      if (same) same.travelerIds.push(t)
      else branches.push({ key, first: own[0].i, travelerIds: [t], items: own.map(x => x.it) })
    }
    branches.sort((a, b) => a.first - b.first)
    segments.push({ kind: 'split', free, branches: branches.map(b => ({ travelerIds: b.travelerIds, items: b.items })) })
    run = []
  }
  for (const it of items) {
    if (isForEveryone(who(it), travelerIds)) {
      closeRun()
      const last = segments[segments.length - 1]
      if (last?.kind === 'common') last.items.push(it)
      else segments.push({ kind: 'common', items: [it] })
    } else run.push(it)
  }
  closeRun()
  return segments
}

/** ¿Algún rato del día el grupo va separado? */
export function isSplitDay<T>(items: T[], travelerIds: readonly string[], who: Who<T>): boolean {
  return travelerIds.length >= 2 && items.some(it => !isForEveryone(who(it), travelerIds))
}

const joinNames = (names: string[]) =>
  names.length <= 1 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`

/** «Mikel y Alex», «Todos», «Todos menos Nerea». */
export function groupLabel(ids: readonly string[], travelers: Pick<Traveler, 'id' | 'name'>[]): string {
  const inGroup = travelers.filter(t => ids.includes(t.id))
  if (!inGroup.length || inGroup.length === travelers.length) return 'Todos'
  const out = travelers.filter(t => !ids.includes(t.id))
  // Con uno solo fuera en un grupo grande se dice antes quién falta que quién va.
  if (out.length === 1 && travelers.length >= 4) return `Todos menos ${out[0].name}`
  return joinNames(inGroup.map(t => t.name))
}

/** Iniciales para el círculo de cada viajero; si dos empiezan igual, dos letras. */
export function travelerInitials(travelers: Pick<Traveler, 'id' | 'name'>[]): Map<string, string> {
  const first = (n: string) => n.trim().charAt(0).toUpperCase()
  const out = new Map<string, string>()
  for (const t of travelers) {
    const clash = travelers.some(o => o.id !== t.id && first(o.name) === first(t.name))
    const name = t.name.trim()
    out.set(t.id, clash ? name.charAt(0).toUpperCase() + name.charAt(1).toLowerCase() : first(name))
  }
  return out
}
