import { useQueries } from '@tanstack/react-query'
import { geocodeQueryOptions } from '@/lib/geocode'
import type { Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import type { Punto } from '../../../../supabase/functions/_shared/ruta'

/** «Hoi An, junto al río» → «Hoi An». */
export const nombreCiudad = (l: string) => l.split(/[,(]/)[0].trim()
export type Ciudades = Map<string, Punto>
const llano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** Dónde está cada parada: la que dio Claude, la del alojamiento o, si no hay más, la del buscador de direcciones. */
export function useCiudades(p: Propuesta, pais: string): Ciudades {
  const out: Ciudades = new Map()
  for (const b of p.bases) {
    const o = b.opciones.find(x => x.lat !== null)
    if (o) out.set(nombreCiudad(b.lugar), { lat: o.lat!, lng: o.lng! })
  }
  const faltan: string[] = []
  for (const n of p.rutas.flatMap(r => r.noches)) {
    const c = nombreCiudad(n.lugar)
    if (out.has(c)) continue
    const base = p.bases.find(b => b.lugar.split(',').some(t => llano(t) === llano(c)))?.opciones.find(x => x.lat !== null)
    if (n.lat !== null && n.lng !== null) out.set(c, { lat: n.lat, lng: n.lng })
    else if (base) out.set(c, { lat: base.lat!, lng: base.lng! })
    else if (!faltan.includes(c)) faltan.push(c)
  }
  const hallados = useQueries({ queries: faltan.map(c => geocodeQueryOptions(`${c}, ${pais}`)) })
  faltan.forEach((c, i) => { const h = hallados[i].data; if (h) out.set(c, h) })
  return out
}
