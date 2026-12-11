import { describe, expect, it } from 'vitest'
import { format } from 'date-fns'
import { instantToStored, wallAsLocal, wallDate, wallTime, wallToStored } from './wallClock'
import { activityToDocFields, docToActivityFields } from './reservationLink'

describe('hora de reloj de las reservas', () => {
  it('guarda lo tecleado tal cual, marcado como UTC', () => {
    expect(wallToStored('2026-12-10', '09:30')).toBe('2026-12-10T09:30:00+00:00')
    expect(wallToStored('2026-12-10', '')).toBe('2026-12-10T00:00:00+00:00')
    expect(wallToStored('', '09:30')).toBeNull()
  })

  it('lee la misma hora que se tecleó, sea cual sea el huso del dispositivo', () => {
    const stored = '2026-12-10T09:30:00+00:00' // así lo devuelve Postgres
    expect(wallDate(stored)).toBe('2026-12-10')
    expect(wallTime(stored)).toBe('09:30')
    expect(format(wallAsLocal(stored)!, 'yyyy-MM-dd HH:mm')).toBe('2026-12-10 09:30')
  })

  it('no cambia de día con horas cercanas a medianoche', () => {
    expect(wallDate('2026-12-10T00:15:00+00:00')).toBe('2026-12-10')
    expect(wallDate('2026-12-10T23:50:00+00:00')).toBe('2026-12-10')
    expect(format(wallAsLocal('2026-12-10T23:50:00+00:00')!, 'yyyy-MM-dd HH:mm')).toBe('2026-12-10 23:50')
  })

  it('entiende una fecha sola (caducidad de un documento) y otros desfases', () => {
    expect(format(wallAsLocal('2036-09-30')!, 'yyyy-MM-dd')).toBe('2036-09-30')
    expect(wallTime('2026-12-10T10:30:00+01:00')).toBe('09:30')
    expect(wallAsLocal(null)).toBeNull()
    expect(wallAsLocal('no es una fecha')).toBeNull()
  })

  it('un instante de .ics se guarda con la hora que marca este dispositivo', () => {
    const instant = new Date(2026, 11, 10, 9, 30).toISOString()
    expect(instantToStored(instant)).toBe('2026-12-10T09:30:00+00:00')
  })

  it('la actividad espejo de una reserva conserva día y hora', () => {
    const days = new Map([['2026-12-10', 'd1'], ['2026-12-11', 'd2']])
    const doc = { category: 'flight' as const, title: 'Vuelo', origin: 'BIO', destination: 'FCO', datetime_start: '2026-12-10T00:15:00+00:00', datetime_end: '2026-12-10T23:50:00+00:00' }
    const f = docToActivityFields(doc, days)!
    expect(f.day_id).toBe('d1')
    expect(f.end_day_id).toBeNull()
    expect(f.start_time).toBe('00:15')
    expect(f.end_time).toBe('23:50')
  })

  it('la reserva creada desde una actividad vuelve a dar la misma hora', () => {
    const d = activityToDocFields(
      { type: 'flight', title: 'Vuelo', origin: null, destination: null, day_id: 'd1', end_day_id: null, start_time: '09:30:00', end_time: '11:45:00' },
      new Map([['d1', '2026-12-10']]), {},
    )
    expect(d.datetime_start).toBe('2026-12-10T09:30:00+00:00')
    expect(wallTime(d.datetime_end)).toBe('11:45')
  })
})
