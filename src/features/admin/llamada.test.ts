import { describe, expect, it } from 'vitest'
import { cuandoEs, enCalendario, enlaceMeet, proximas } from './llamada'

const l = (request_id: string, cuando: string) => ({ request_id, cuando, enlace: 'https://meet.google.com/abc-defg-hij' })

describe('videollamada', () => {
  it('solo vale un enlace de Meet, y sale limpio', () => {
    for (const x of ['https://meet.google.com/abc-defg-hij', ' meet.google.com/ABC-defg-hij?authuser=0 ', 'http://meet.google.com/abc-defg-hij/']) expect(enlaceMeet(x)).toBe('https://meet.google.com/abc-defg-hij')
    for (const x of ['', 'https://meet.google.com/', 'https://meet.google.com/new', 'https://meet.google.com.malo.com/abc-defg-hij', 'javascript:alert(1)//meet.google.com/abc-defg-hij', 'https://zoom.us/j/1']) expect(enlaceMeet(x)).toBeNull()
  })
  it('al cliente se le dice en hora peninsular, en invierno y en verano', () => {
    expect(cuandoEs('2027-01-07T17:00:00Z')).toBe('jueves 7 de enero a las 18:00')
    expect(cuandoEs('2027-07-07T16:30:00Z')).toBe('miércoles 7 de julio a las 18:30')
  })
  it('las que vienen, en orden y con margen si va tarde', () => {
    const xs = [l('c', '2027-01-09T10:00:00Z'), l('a', '2027-01-07T07:00:00Z'), l('b', '2027-01-07T09:00:00Z')]
    expect(proximas(xs, new Date('2027-01-07T10:00:00Z')).map(x => x.request_id)).toEqual(['b', 'c'])
  })
  it('el calendario dura media hora', () => {
    expect(new URL(enCalendario(l('a', '2027-01-07T17:00:00.000Z'), 'Japón')).searchParams.get('dates')).toBe('20270107T170000Z/20270107T173000Z')
  })
})
