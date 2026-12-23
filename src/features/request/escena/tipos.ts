export interface Punto { lat: number; lng: number }
export type Estacion = 'invierno' | 'primavera' | 'verano' | 'otono'
export type Encuadre = 'general' | 'grupo' | 'alojamiento' | 'camino' | 'mesa'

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
