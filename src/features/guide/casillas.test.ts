import { describe, expect, it } from 'vitest'
import { partir } from './casillas'

describe('partir', () => {
  it('separa lo que hay que hacer de su detalle', () => {
    expect(partir('Pasaporte en vigor los dos. El DNI no sirve.')).toEqual(['Pasaporte en vigor los dos', 'El DNI no sirve.'])
    expect(partir('Billete de vuelta a mano: lo pueden pedir al entrar.')).toEqual(['Billete de vuelta a mano', 'Lo pueden pedir al entrar.'])
  })
  it('deja entera la frase que no tiene detalle', () => {
    expect(partir('Mirad la ficha del Ministerio unos días antes, por si algo ha cambiado.')).toBeNull()
  })
  it('no corta en horas, precios ni abreviaturas', () => {
    expect(partir('Taxi a las 19:30 por 1.200 pesos')).toBeNull()
    expect(partir('Hotel en Avda. Central, dos noches')).toBeNull()
    expect(partir('Llevar aprox. 200 dólares. En billetes pequeños.')).toEqual(['Llevar aprox. 200 dólares', 'En billetes pequeños.'])
  })
})
