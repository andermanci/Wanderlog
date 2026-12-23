export interface Punto { lat: number; lng: number }
export type Estacion = 'invierno' | 'primavera' | 'verano' | 'otono'
export type Encuadre = 'general' | 'grupo' | 'alojamiento' | 'camino' | 'mesa'

/** El espacio alrededor del globo. Azul y no negro: también tiñe la barra del navegador. Está repetido en las clases de las pantallas (`#13204a`). */
export const ESPACIO = '#13204a'
/** Arriba y abajo del cielo de la isla. */
export const CIELO: Record<Estacion | 'noche', [string, string]> = {
  primavera: ['#8cc7e8', '#fde8e4'], verano: ['#5fb4e6', '#fff0d2'], otono: ['#8fb3cf', '#fbd9b0'], invierno: ['#9fbfd8', '#eef3f8'], noche: ['#1c2350', '#d98a78'],
}
/** El color de arriba del todo, para que la barra del navegador siga a la escena. */
export const colorArriba = (e: EstadoEscena) => e.vista === 'globo' ? ESPACIO : CIELO[e.noche ? 'noche' : e.estacion][0]

/** Lo que la escena necesita saber del formulario. Nada de textos personales. */
export interface EstadoEscena {
  vista: 'globo' | 'isla'
  encuadre: Encuadre
  destino: Punto | null
  origen: Punto | null
  /** «No lo sé todavía»: destellan sitios por todo el mundo. */
  sorpresa: boolean
  estacion: Estacion
  adultos: number
  menores: number
  alojamiento: string | null
  /** 0 = sin elegir · 1 tranquilo · 2 equilibrado · 3 a tope */
  ritmo: number
  intereses: string[]
  noche: boolean
  /** Aleja el globo (1 = lo normal): la portada lo quiere entero y sin tapar el texto. */
  lejos?: number
  despegue: boolean
}

/** Estación en el destino. En el trópico no hay invierno que enseñar. */
export function estacionDe(mes: number | null, lat: number | null): Estacion {
  if (mes === null) return 'verano'
  if (lat !== null && Math.abs(lat) < 23.5) return 'verano'
  const m = lat !== null && lat < 0 ? (mes + 6) % 12 : mes
  if (m === 11 || m <= 1) return 'invierno'
  if (m <= 4) return 'primavera'
  return m <= 7 ? 'verano' : 'otono'
}
