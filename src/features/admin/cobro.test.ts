import { describe, expect, it } from 'vitest'
import { limpiarRespuestas, sinContacto } from '../../../supabase/functions/_shared/tripRequest'
import { cobro, precioValido } from './solicitudes'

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
