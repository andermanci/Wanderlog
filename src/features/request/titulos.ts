import type { Paso } from '../../../supabase/functions/_shared/tripRequest'

export const TITULOS: Record<Paso, { titulo: string; nota: string }> = {
  destino: { titulo: '¿A dónde os apetece ir?', nota: 'Una ciudad, un país o una idea. Si no lo tenéis claro, también vale.' },
  salida: { titulo: '¿Desde dónde salís?', nota: 'Así pensamos en vuelos y horarios que tengan sentido.' },
  fechas: { titulo: '¿Cuándo sería?', nota: 'Si aún no hay fechas cerradas, con el mes nos vale.' },
  grupo: { titulo: '¿Quiénes vais?', nota: 'No es lo mismo un viaje en pareja que con niños.' },
  alojamiento: { titulo: '¿Dónde os gusta dormir?', nota: 'Podéis elegir más de uno.' },
  presupuesto: { titulo: '¿Con qué presupuesto contáis?', nota: 'Aproximado. Nos sirve para proponer cosas a vuestro alcance.' },
  ritmo: { titulo: '¿A qué ritmo viajáis?', nota: 'Esto decide cuántas cosas ponemos en cada día.' },
  gustos: { titulo: '¿Qué no puede faltar?', nota: 'Tocad todo lo que os guste y mirad cómo crece la isla.' },
  comida: { titulo: '¿Y a la hora de comer?', nota: 'Buscaremos sitios que os encajen, cerca de cada plan.' },
  contacto: { titulo: '¿A quién contestamos?', nota: 'Os escribimos con el precio y los siguientes pasos. Sin compromiso.' },
}
