import { describe, expect, it } from 'vitest'
import type { AdminRequestRow } from '@/types/database'
import { limpiarRespuestas, sinContacto } from '../../../supabase/functions/_shared/tripRequest'
import { euroHora, mediaHora, minutosValidos } from './tiempo'

const answers = sinContacto(limpiarRespuestas({ destinoModo: 'sitio', destino: 'Japón', fechasModo: 'exactas', desde: '2027-04-03', hasta: '2027-04-15', adultos: 2, menores: [] }))
const fila = (id: string, precio: number, status: AdminRequestRow['status'] = 'entregada'): AdminRequestRow => ({ id, nombre: id, correo: null, answers, status, trip_id: null, created_at: '2026-12-20T10:00:00Z', total_count: 1, precio, acepto_at: null, pago1_at: null, pago2_at: null, pidio_ya: null, tarifa: null })

describe('el tiempo', () => {
  it('valida los minutos', () => {
    expect(['1', '90', '1440'].map(minutosValidos)).toEqual([1, 90, 1440])
    expect(['', '0', '1441', '1.5', '1,5', '-3', 'dos'].map(minutosValidos)).toEqual(Array(7).fill(null))
  })
  it('euros por hora', () => {
    expect(euroHora(455, 390)).toBe(70)
    expect(euroHora(0, 60)).toBeNull()
    expect(euroHora(455, 0)).toBeNull()
  })
  it('la media pesa las horas y solo cuenta entregados con precio y tiempo', () => {
    const t = new Map([['a', 600], ['b', 60], ['c', 60], ['d', 60]])
    expect(mediaHora([fila('a', 300), fila('b', 140), fila('c', 0), fila('d', 999, 'aceptada'), fila('e', 500)], t)).toEqual({ hora: 40, viajes: 2 })
    expect(mediaHora([fila('e', 500)], t)).toBeNull()
  })
})
