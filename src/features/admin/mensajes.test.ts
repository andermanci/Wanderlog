import { describe, expect, it } from 'vitest'
import { limpiarRespuestas, sinContacto } from '../../../supabase/functions/_shared/tripRequest'
import { correoA, mensajeAceptar, mensajeOpinion } from './mensajes'

const con = (x: object) => sinContacto(limpiarRespuestas({ destinoModo: 'sitio', destino: 'Japón', fechasModo: 'exactas', desde: '2027-04-03', hasta: '2027-04-15', adultos: 2, menores: [13], presupuestoTipo: 'total', presupuesto: 8500, dieta: 'celiaquía', consienteSalud: true, ...x }))

describe('mensaje al aceptar', () => {
  const t = mensajeAceptar({ nombre: ' Ana  Ruiz', answers: con({}) }, 455)
  it('lleva lo entendido y el precio', () => {
    expect(t.startsWith('Hola, Ana:\n')).toBe(true)
    for (const x of ['Destino: Japón', '2 adultos y 1 menor', '455']) expect(t).toContain(x)
  })
  it('dos rondas, y sin cobrar no habla de pagos', () => {
    expect(t).toContain('dos rondas de cambios')
    expect(mensajeAceptar({ nombre: 'Ana', answers: con({}) }, 0)).not.toMatch(/mitad|cuesta|0 €|pagas nada/)
  })
  it('explica los 14 días y da la frase para empezar ya, solo si se cobra', () => {
    for (const x of ['14 días naturales', 'mi viaje (Japón)', '«Sí, quiero el viaje. Os pido que empecéis', 'ya no podré desistir', 'la mitad del trabajo']) expect(t).toContain(x)
    expect(mensajeAceptar({ nombre: 'Ana', answers: con({}) }, 0)).not.toMatch(/desist|14 días/)
  })
  it('enlaza las condiciones solo si están publicadas', () => {
    expect(t).not.toMatch(/condiciones/)
    const c = mensajeAceptar({ nombre: 'Ana', answers: con({}) }, 455, 'https://x.test/condiciones')
    for (const x of ['y acepto las condiciones. Os pido', 'aquí: https://x.test/condiciones']) expect(c).toContain(x)
  })
  it('ni datos de salud, ni plazos, ni Claude', () => { expect(t).not.toMatch(/celia|Claude|en \d+ (días|horas)|semana/i) })
  it('el correo conserva saltos y signos', () => {
    const u = new URL(correoA('a+b@example.com', 'Tu viaje: A & B', 'uno\ndos & tres'))
    expect([decodeURIComponent(u.pathname), u.searchParams.get('subject'), u.searchParams.get('body')]).toEqual(['a+b@example.com', 'Tu viaje: A & B', 'uno\r\ndos & tres'])
  })
})

describe('mensaje a la vuelta', () => {
  it('nombra el destino solo si lo conocemos y pide permiso', () => {
    const t = mensajeOpinion({ nombre: 'Ana Ruiz', answers: con({}) })
    for (const x of ['Hola, Ana:', 'el viaje a Japón?', 'Sin tu permiso no publicaremos nada']) expect(t).toContain(x)
    expect(t).not.toMatch(/celia|Claude/i)
    for (const x of [{ destino: 'algo de playa' }, { destinoModo: 'sorpresa', destino: '' }]) expect(mensajeOpinion({ nombre: 'Ana', answers: con(x) })).toContain('ido el viaje?')
  })
})
