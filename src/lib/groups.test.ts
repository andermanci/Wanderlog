import { describe, expect, it } from 'vitest'
import { groupLabel, isForEveryone, isSplitDay, legPairsForDay, participantsOf, pathsForDay, segmentsForDay, travelerInitials } from './groups'

interface Row { id: string; who: string[] }
const who = (r: Row) => r.who
const FAMILY = ['mikel', 'nerea', 'karle', 'alex']
const row = (id: string, ...ids: string[]): Row => ({ id, who: ids })
const ids = (rows: Row[]) => rows.map(r => r.id)
const pairs = (rows: Row[], family = FAMILY) => legPairsForDay(rows, family, who).map(([a, b]) => `${a.id}>${b.id}`)

describe('participantsOf', () => {
  it('vacío significa todo el grupo', () => {
    expect(participantsOf([], FAMILY)).toEqual(FAMILY)
    expect(participantsOf(null, FAMILY)).toEqual(FAMILY)
  })
  it('ignora a un viajero borrado, y si solo quedaba él vuelve a ser de todos', () => {
    expect(participantsOf(['mikel', 'borrado'], FAMILY)).toEqual(['mikel'])
    expect(participantsOf(['borrado'], FAMILY)).toEqual(FAMILY)
  })
  it('marcar a todos es lo mismo que no marcar a nadie', () => {
    expect(isForEveryone([...FAMILY], FAMILY)).toBe(true)
    expect(isForEveryone(['mikel'], FAMILY)).toBe(false)
  })
  it('con menos de dos viajeros no hay de quién separarse', () => {
    expect(isForEveryone(['mikel'], ['mikel'])).toBe(true)
    expect(isForEveryone(['x'], [])).toBe(true)
  })
})

describe('un día sin separaciones se comporta como siempre', () => {
  const day = [row('a'), row('b'), row('c')]
  it('un solo recorrido con todo', () => {
    const paths = pathsForDay(day, FAMILY, who)
    expect(paths).toHaveLength(1)
    expect(paths[0].items).toBe(day)
  })
  it('los trayectos son los consecutivos', () => {
    expect(pairs(day)).toEqual(['a>b', 'b>c'])
    expect(pairs(day, [])).toEqual(['a>b', 'b>c'])
  })
  it('un único tramo común', () => {
    expect(segmentsForDay(day, FAMILY, who)).toEqual([{ kind: 'common', items: day }])
    expect(isSplitDay(day, FAMILY, who)).toBe(false)
  })
  it('lo marcado no cuenta si el viaje no tiene viajeros', () => {
    const marked = [row('a'), row('b', 'mikel'), row('c')]
    expect(pairs(marked, [])).toEqual(['a>b', 'b>c'])
    expect(isSplitDay(marked, [], who)).toBe(false)
  })
})

describe('dos y dos', () => {
  // Camden (todos) → Emirates (Mikel, Alex) / Primrose + tiendas (Nerea, Karle) → luces (todos)
  const day = [
    row('camden'),
    row('primrose', 'nerea', 'karle'),
    row('emirates', 'mikel', 'alex'),
    row('tiendas', 'nerea', 'karle'),
    row('luces'),
  ]
  it('dos recorridos, uno por grupo', () => {
    const paths = pathsForDay(day, FAMILY, who)
    expect(paths.map(p => [p.travelerIds, ids(p.items)])).toEqual([
      [['mikel', 'alex'], ['camden', 'emirates', 'luces']],
      [['nerea', 'karle'], ['camden', 'primrose', 'tiendas', 'luces']],
    ])
  })
  it('sale un trayecto hacia cada rama y llega uno desde cada una', () => {
    expect(pairs(day)).toEqual(['camden>primrose', 'camden>emirates', 'primrose>tiendas', 'emirates>luces', 'tiendas>luces'])
  })
  it('no hay trayecto entre paradas de grupos distintos', () => {
    expect(pairs(day)).not.toContain('primrose>emirates')
    expect(pairs(day)).not.toContain('emirates>tiendas')
  })
  it('común · separados con dos ramas · común', () => {
    const segs = segmentsForDay(day, FAMILY, who)
    expect(segs.map(s => s.kind)).toEqual(['common', 'split', 'common'])
    const split = segs[1] as Extract<typeof segs[number], { kind: 'split' }>
    expect(split.free).toEqual([])
    expect(split.branches.map(b => [b.travelerIds, ids(b.items)])).toEqual([
      [['nerea', 'karle'], ['primrose', 'tiendas']],
      [['mikel', 'alex'], ['emirates']],
    ])
    expect(isSplitDay(day, FAMILY, who)).toBe(true)
  })
})

describe('otros repartos', () => {
  it('tres y uno', () => {
    const day = [row('a'), row('museo', 'mikel', 'nerea', 'karle'), row('siesta', 'alex'), row('b')]
    expect(pairs(day)).toEqual(['a>museo', 'a>siesta', 'museo>b', 'siesta>b'])
  })
  it('quien no tiene nada en el tramo queda con tiempo libre y va directo al siguiente punto común', () => {
    const day = [row('a'), row('emirates', 'mikel', 'alex'), row('b')]
    const split = segmentsForDay(day, FAMILY, who)[1] as { kind: 'split'; branches: { travelerIds: string[] }[]; free: string[] }
    expect(split.free).toEqual(['nerea', 'karle'])
    expect(split.branches.map(b => b.travelerIds)).toEqual([['mikel', 'alex']])
    expect(pairs(day)).toEqual(['a>emirates', 'a>b', 'emirates>b'])
  })
  it('un día que empieza o acaba separado', () => {
    const day = [row('x', 'mikel'), row('y', 'nerea', 'karle', 'alex'), row('z')]
    expect(segmentsForDay(day, FAMILY, who).map(s => s.kind)).toEqual(['split', 'common'])
    expect(pairs(day)).toEqual(['x>z', 'y>z'])
  })
  it('el hotel en medio, sin marcar, junta a todos', () => {
    const day = [row('x', 'mikel', 'alex'), row('hotel'), row('y', 'nerea', 'karle')]
    expect(segmentsForDay(day, FAMILY, who).map(s => s.kind)).toEqual(['split', 'common', 'split'])
    expect(pairs(day)).toEqual(['x>hotel', 'hotel>y'])
  })
})

describe('nombres', () => {
  const T = FAMILY.map(id => ({ id, name: id[0].toUpperCase() + id.slice(1) }))
  it('nombra al grupo', () => {
    expect(groupLabel(['mikel', 'alex'], T)).toBe('Mikel y Alex')
    expect(groupLabel(['mikel', 'nerea', 'karle'], T)).toBe('Todos menos Alex')
    expect(groupLabel([], T)).toBe('Todos')
    expect(groupLabel(FAMILY, T)).toBe('Todos')
    expect(groupLabel(['nerea'], T)).toBe('Nerea')
  })
  it('iniciales, con dos letras si coinciden', () => {
    const m = travelerInitials([...T, { id: 'maria', name: 'María' }])
    expect(m.get('nerea')).toBe('N')
    expect(m.get('mikel')).toBe('Mi')
    expect(m.get('maria')).toBe('Ma')
  })
})
