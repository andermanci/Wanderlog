import { describe, expect, it } from 'vitest'
import type { AdminRequestRow, RequestSignals } from '@/types/database'
import { limpiarRespuestas, sinContacto } from '../../../supabase/functions/_shared/tripRequest'
import { coinciden, cuando, repartir, semanas } from './calendario'

const fila = (id: string, desde: string, hasta: string, x: Partial<AdminRequestRow> = {}): AdminRequestRow => ({
  id, nombre: id, correo: null, answers: sinContacto(limpiarRespuestas({ destinoModo: 'sitio', destino: 'Japón', adultos: 2, menores: [], ...(desde ? { fechasModo: 'exactas', desde, hasta } : { fechasModo: 'flexibles', mes: '2027-04', noches: 7 }) })),
  status: 'aceptada', trip_id: null, created_at: '2026-12-20T10:00:00Z', total_count: 1, precio: null, acepto_at: null, pago1_at: null, pago2_at: null, pidio_ya: null, tarifa: null, ...x,
})
const senal = (id: string, inicio: string, fin: string) => new Map([[id, { request_id: id, inicio, fin } as RequestSignals]])
const de = (...f: AdminRequestRow[]) => repartir(f, undefined).viajes

describe('calendario', () => {
  it('reparte: con fechas, solo con mes y descartadas fuera', () => {
    const r = repartir([fila('b', '2027-04-10', '2027-04-12'), fila('a', '2027-04-03', '2027-04-15', { acepto_at: 'x' }), fila('c', '', ''), fila('d', '2027-04-01', '2027-04-02', { status: 'descartada' })], undefined)
    expect(r.viajes.map(v => [v.s.id, v.estado])).toEqual([['a', 'en_marcha'], ['b', 'sin_confirmar']])
    expect(r.sinDia.map(s => s.id)).toEqual(['c'])
  })
  it('mandan las fechas del viaje creado', () => {
    expect(repartir([fila('c', '', '')], senal('c', '2027-04-05', '2027-04-11'))).toMatchObject({ viajes: [{ desde: '2027-04-05', hasta: '2027-04-11' }], sinDia: [] })
    expect(repartir([fila('a', '2027-04-03', '2027-04-15')], senal('a', '2027-05-01', '2027-05-09')).viajes[0].desde).toBe('2027-05-01')
  })
  it('parte las barras por semanas y no las pisa', () => {
    // Abril de 2027 empieza en jueves.
    const s = semanas('2027-04', de(fila('a', '2027-04-03', '2027-04-15'), fila('b', '2027-04-05', '2027-04-07'), fila('c', '2027-04-08', '2027-04-09')))
    expect(s).toHaveLength(5)
    expect(s[0].dias[0]).toBe('2027-03-29')
    expect(s[0].barras).toMatchObject([{ col: 5, ancho: 2, carril: 0, empieza: true, acaba: false }])
    expect(s[1].barras.map(b => [b.v.s.id, b.col, b.ancho, b.carril])).toEqual([['a', 0, 7, 0], ['b', 0, 3, 1], ['c', 3, 2, 1]])
    expect(s[1].carriles).toBe(2)
    expect(s[2].barras).toMatchObject([{ col: 0, ancho: 4, empieza: false, acaba: true }])
    expect(s[4].barras).toEqual([])
  })
  it('dice cuándo coinciden más', () => {
    const v = de(fila('a', '2027-04-03', '2027-04-15'), fila('b', '2027-04-10', '2027-04-20'), fila('c', '2027-04-12', '2027-04-13'))
    expect(coinciden('2027-04', v)).toMatchObject({ desde: '2027-04-12', hasta: '2027-04-13', viajes: [{}, {}, {}] })
    expect(coinciden('2027-04', de(fila('a', '2027-04-03', '2027-04-05'), fila('b', '2027-04-06', '2027-04-08')))).toBeNull()
    expect(coinciden('2027-03', v)).toBeNull()
  })
  it('cómo está hoy', () => {
    const v = { desde: '2027-04-03', hasta: '2027-04-15' }
    expect(['2027-03-25', '2027-04-02', '2027-04-03', '2027-04-08', '2027-04-15', '2027-04-16'].map(h => cuando(v, h)))
      .toEqual(['Sale en 9 días', 'Sale mañana', 'Sale hoy', 'De viaje ahora', 'Vuelve hoy', 'Ya han vuelto'])
  })
})
