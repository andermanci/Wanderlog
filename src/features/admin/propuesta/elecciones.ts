import { BedDouble, Bus, Coffee, MapPin, Plane, Utensils, type LucideIcon } from 'lucide-react'
import type { Dia, Eleccion, Marcas, Opcion, Propuesta, TipoBloque } from '../../../../supabase/functions/_shared/propuesta'
import type { Tramo } from '../../../../supabase/functions/_shared/ruta'
import { nombreCiudad } from './ciudades'
import { sin } from './contexto'
import type { Sitio } from './fotos'

export const ICONO: Record<TipoBloque | 'hotel', LucideIcon> = { visita: MapPin, comida: Utensils, traslado: Bus, vuelo: Plane, libre: Coffee, hotel: BedDouble }

export const poner = (e: Eleccion, id: string) => (x: Marcas) => ({ elige: id === e.opciones[0].id ? sin(x.elige, e.id) : { ...x.elige, [e.id]: id } })
const punto = (o: Opcion) => o.lat !== null && o.lng !== null ? { lat: o.lat, lng: o.lng } : null
/** Dónde buscar la foto. Un hotel se puede buscar por su nombre; una visita, solo si trae su ficha: «paseo por el centro» daría cualquier cosa. */
export const sitioDe = (o: Opcion, hotelEn?: string): Sitio => o.place_id ? { place_id: o.place_id } : hotelEn ? { busca: `${o.titulo}, ${hotelEn}`, cerca: punto(o), radio: 2, nombre: o.titulo } : {}

/** Los traslados y vuelos no llevan número: no son una parada. */
export const numerar = (ts: Tramo[]) => { let n = 0; return ts.map(t => ({ ...t, n: t.bloque.tipo === 'traslado' || t.bloque.tipo === 'vuelo' ? 0 : ++n })) }

export const baseDe = (p: Propuesta, f: string) => p.bases.find(b => b.desde <= f && f < b.hasta)
/** La foto de un día: la de su primera visita con ficha; si no hay, la de la ciudad. */
export function fotoDia(p: Propuesta, d: Dia, pais: string): Sitio {
  const o = [...d.bloques.filter(b => b.tipo === 'visita'), ...d.bloques.filter(b => b.tipo === 'comida')].flatMap(b => b.opciones).find(x => x.place_id)
  const b = baseDe(p, d.fecha)
  return o ? { place_id: o.place_id } : b ? { busca: `${nombreCiudad(b.lugar)}, ${pais}` } : {}
}
