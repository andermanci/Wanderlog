import { describe, expect, it } from 'vitest'
import type { AdminRequestRow, RequestSignals } from '@/types/database'
import { limpiarRespuestas, sinContacto } from '../../../supabase/functions/_shared/tripRequest'
import { dinero, tarea } from './hoy'

const ahora = new Date('2026-12-24T12:00:00Z'), hace = (min: number) => new Date(ahora.getTime() - min * 60_000).toISOString()
const answers = sinContacto(limpiarRespuestas({ destinoModo: 'sitio', destino: 'Japón', fechasModo: 'exactas', desde: '2027-04-03', hasta: '2027-04-15', adultos: 2, menores: [] }))
const fila = (x: Partial<AdminRequestRow> = {}): AdminRequestRow => ({ id: 'r', nombre: 'Ana', correo: null, answers, status: 'aceptada', trip_id: null, created_at: hace(9), total_count: 1, precio: 455, acepto_at: hace(5), pago1_at: hace(5), pago2_at: null, pidio_ya: true, tarifa: null, ...x })
const senal = (x: Partial<RequestSignals>): RequestSignals => ({ request_id: 'r', propuesta_at: null, lista_at: null, accion: null, compartida: false, contesto_at: null, avance_at: null, inicio: null, fin: null, ...x })
const t = (x: Partial<AdminRequestRow>, y?: Partial<RequestSignals>) => tarea(fila(x), y && senal(y), ahora)
const lista = { propuesta_at: hace(900), lista_at: hace(900) }

describe('qué toca', () => {
  it('antes de empezar', () => {
    expect(t({ status: 'nueva', acepto_at: null, pago1_at: null })).toMatchObject({ texto: 'Léela y decide', mia: true })
    expect(t({ acepto_at: null, pago1_at: null })).toMatchObject({ texto: 'Espera a que te diga que sí', mia: false })
    expect(t({ pago1_at: null })).toMatchObject({ texto: 'Falta la primera mitad: 228 €', mia: false })
    expect(t({ pidio_ya: false })).toMatchObject({ texto: 'Podéis empezar el 8 de enero', mia: false })
    expect(t({})).toMatchObject({ texto: 'Prepárala con Claude', mia: true })
  })
  it('con Claude y la propuesta', () => {
    expect(t({}, { avance_at: hace(10) })).toMatchObject({ mia: false })
    expect(t({}, { propuesta_at: hace(90), avance_at: hace(10) })).toMatchObject({ mia: false })
    expect(t({}, { propuesta_at: hace(90) })).toMatchObject({ texto: 'Claude se ha quedado a medias', mia: true })
    expect(t({}, lista)).toMatchObject({ texto: 'Elige en la propuesta', a: '/admin/solicitudes/r/propuesta' })
    expect(t({}, { ...lista, compartida: true })).toMatchObject({ texto: 'El cliente tiene la propuesta', mia: false })
    expect(t({}, { ...lista, compartida: true, contesto_at: hace(5) })).toMatchObject({ texto: 'Ha contestado a la propuesta', mia: true })
    expect(t({}, { ...lista, contesto_at: hace(5), accion: 'crear' })?.texto).toBe('Pídele a Claude que cree el viaje')
    // Si hay propuesta, lo que manda es la propuesta aunque no se apuntara el sí.
    expect(t({ acepto_at: null, pago1_at: null }, lista)?.texto).toBe('Elige en la propuesta')
  })
  it('con el viaje hecho, cobrar antes de entregar', () => {
    const r = { status: 'en_revision' as const, trip_id: 'x' }
    expect(t(r)?.texto).toBe('Revisa el viaje y cobra la segunda mitad')
    expect(t({ ...r, pago2_at: hace(1) })?.texto).toBe('Revisa el viaje y entrégalo')
  })
  it('entregada: cobrar, preguntar y nada más', () => {
    const e = { status: 'entregada' as const, trip_id: 'x' }
    expect(t(e, { fin: '2026-12-20' })?.texto).toBe('Falta la segunda mitad: 227 €')
    expect(t({ ...e, pago2_at: hace(1) }, { fin: '2026-12-20' })?.texto).toBe('Ya han vuelto: pide su opinión')
    expect(t({ ...e, pago2_at: hace(1) }, { fin: '2027-01-20' })).toBeNull()
    expect(t({ status: 'descartada' })).toBeNull()
  })
  it('si sale pronto, va lo primero aunque se espere al cliente', () => {
    const p = t({}, { ...lista, compartida: true, inicio: '2027-01-02' })!
    expect(p).toMatchObject({ prisa: 'Sale en 9 días y no está entregado', mia: true })
    expect(p.orden).toBeLessThan(t({}, { ...lista, contesto_at: hace(1) })!.orden)
    expect(t({ pidio_ya: false }, { inicio: '2027-01-02' })?.texto).toBe('Pregúntale si quiere que empecéis ya')
    expect(t({}, { inicio: '2027-01-08' })?.prisa).toBeUndefined()
    expect(t({}, { inicio: '2026-12-25' })?.prisa).toBe('Sale mañana y no está entregado')
    expect(t({}, { inicio: '2026-12-01' })?.prisa).toBe('La fecha de salida ya ha pasado')
  })
})

describe('el dinero', () => {
  it('cobrado este mes, pendiente y medio', () => {
    expect(dinero([
      fila(), fila({ precio: 300, pago1_at: '2026-11-20T10:00:00Z', pago2_at: hace(1) }), fila({ precio: 0, pago1_at: null }),
      fila({ acepto_at: null, pago1_at: null }), fila({ precio: 200, status: 'descartada' }),
    ], ahora)).toEqual({ cobrado: 228 + 150 + 100, pendiente: 227, medio: 378, viajes: 2 })
    expect(dinero([], ahora).medio).toBeNull()
  })
})
