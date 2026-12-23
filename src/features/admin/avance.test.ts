import { describe, expect, it } from 'vitest'
import { avance, type Apunte } from '../../../supabase/functions/_shared/avance'

const x = (...fases: string[]): Apunte[] => fases.map((fase, i) => ({ id: i, fase, texto: fase, queda: null, enlace: null, place_id: null, created_at: '2026-12-23T10:00:00Z' }))
const estados = (xs: Apunte[]) => avance(xs)!.fases.map(f => f.estado[0]).join('')

describe('en qué va Claude', () => {
  it('sin nada, nada', () => { expect(avance([])).toBeNull(); expect(avance(x('rara'))).toBeNull() })
  it('marca lo hecho, lo de ahora y lo que falta', () => expect(estados(x('entender', 'investigar', 'ruta'))).toBe('hhafff'))
  it('volver atrás no borra lo hecho', () => expect(estados(x('entender', 'investigar', 'ruta', 'precios', 'ruta'))).toBe('hhahff'))
  it('terminada', () => { const a = avance(x('dias', 'revisar', 'lista'))!; expect(a.terminado).toBe(true); expect(estados(x('dias', 'lista'))).toBe('hhhhhh') })
  it('rehacerla o crear el viaje es otra vuelta', () => {
    expect(avance(x('dias', 'lista', 'investigar'))!).toMatchObject({ terminado: false, apuntes: [{ fase: 'investigar' }] })
    expect(avance(x('dias', 'lista', 'crear', 'plan'))!).toMatchObject({ tarea: 'viaje', apuntes: [{ id: 2 }, { id: 3 }] })
    expect(avance(x('investigar', 'lista', 'dias', 'lista'))!.apuntes).toHaveLength(2)
  })
  it('lo que queda es lo último que dijo', () => { const xs = x('entender', 'investigar', 'ruta'); xs[1].queda = 'dos'; xs[0].queda = 'uno'; expect(avance(xs)!.queda).toBe('dos') })
})
