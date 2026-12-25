import { describe, expect, it } from 'vitest'
import { limpiarRespuestas, sinContacto } from '../../../supabase/functions/_shared/tripRequest'
import { cobro, esperaHasta, finDe, precioValido, reciente } from './solicitudes'

const answers = sinContacto(limpiarRespuestas({ destinoModo: 'sitio', destino: 'Japón', fechasModo: 'exactas', desde: '2027-04-03', hasta: '2027-04-15', adultos: 2, menores: [] }))
const con = (x: object) => cobro({ answers, status: 'aceptada', trip_id: null, tarifa: null, precio: null, acepto_at: null, pago1_at: null, pago2_at: null, ...x })
const si = { precio: 455, acepto_at: 'x' }

describe('cobro', () => {
  it('las mitades suman el precio', () => { expect(con({ precio: 455 }).mitades).toEqual([228, 227]); expect(con({}).precio).toBe(455) })
  it('qué falta en cada momento', () => {
    expect(con({}).falta).toBe('acepto')
    expect(con(si).falta).toBe('pago1')
    expect(con({ ...si, pago1_at: 'x' })).toMatchObject({ toca: 'pago2', falta: null })
    expect(con({ ...si, pago1_at: 'x', status: 'entregada' }).falta).toBe('pago2')
    // Con el viaje hecho se pide ya, antes de entregarlo.
    expect(con({ ...si, pago1_at: 'x', status: 'en_revision', trip_id: 'x' }).falta).toBe('pago2')
    expect(con({ ...si, pago1_at: 'x', pago2_at: 'x', status: 'entregada' })).toMatchObject({ toca: null, falta: null })
  })
  it('no reclama lo que no se cobra ni lo que no se apuntó', () => {
    expect(con({ precio: 0, acepto_at: 'x' }).toca).toBeNull()
    expect(con({ status: 'entregada' }).falta).toBeNull()
    expect(con({ trip_id: 'x' }).falta).toBeNull()
    expect(con({ ...si, status: 'descartada' }).falta).toBeNull()
  })
  it('precio escrito', () => { expect(['228', '0', '', '1.200', '-5', '20001'].map(precioValido)).toEqual([228, 0, null, null, null, null]) })
})

describe('los 14 días', () => {
  const con = (x: object, hoy = '2026-12-24') => esperaHasta({ answers, status: 'aceptada', trip_id: null, tarifa: null, precio: 455, acepto_at: '2026-12-24T10:00:00Z', pago1_at: null, pago2_at: null, pidio_ya: false, ...x }, hoy)
  it('se empieza cuando ha terminado el último día', () => {
    expect(con({})).toBe('2027-01-08')
    expect(con({ pidio_ya: null, pago1_at: 'x' }, '2027-01-07')).toBe('2027-01-08')
    expect(con({}, '2027-01-08')).toBeNull()
  })
  it('no se espera si lo pidió, si no se cobra o si ya hay viaje', () => {
    for (const x of [{ pidio_ya: true }, { precio: 0 }, { trip_id: 'x' }, { acepto_at: null }, { status: 'descartada' }]) expect(con(x)).toBeNull()
  })
})

describe('a la vuelta', () => {
  it('manda la fecha del viaje enlazado', () => {
    const v = [{ id: 't', end_date: '2027-05-02' }]
    expect(finDe({ answers, trip_id: 't' }, v)).toBe('2027-05-02')
    expect(finDe({ answers, trip_id: null }, v)).toBe('2027-04-15')
    expect(finDe({ answers: { ...answers, fechasModo: 'flexibles' }, trip_id: null }, v)).toBeNull()
  })
  it('se recuerda desde el día siguiente y durante un mes', () => {
    expect(['2027-04-15', '2027-04-16', '2027-05-15', '2027-05-16'].map(h => reciente('2027-04-15', h))).toEqual([false, true, true, false])
  })
})
