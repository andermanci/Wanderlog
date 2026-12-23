import type { Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import type { Punto } from '../../../../supabase/functions/_shared/ruta'

/** «Hoi An, junto al río» → «Hoi An». */
export const nombreCiudad = (l: string) => l.split(/[,(]/)[0].trim()
export type Ciudades = Map<string, Punto>
const llano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

/** Dónde está cada parada, si se sabe: la que dio Claude o la del alojamiento. Sirve para no coger la foto de una ciudad que se llama igual. */
export function ciudadesDe(p: Propuesta): Ciudades {
  const out: Ciudades = new Map()
  for (const b of p.bases) {
    const o = b.opciones.find(x => x.lat !== null)
    if (o) out.set(nombreCiudad(b.lugar), { lat: o.lat!, lng: o.lng! })
  }
  for (const n of p.rutas.flatMap(r => r.noches)) {
    const c = nombreCiudad(n.lugar)
    if (out.has(c)) continue
    const base = p.bases.find(b => b.lugar.split(',').some(t => llano(t) === llano(c)))?.opciones.find(x => x.lat !== null)
    if (n.lat !== null && n.lng !== null) out.set(c, { lat: n.lat, lng: n.lng })
    else if (base) out.set(c, { lat: base.lat!, lng: base.lng! })
  }
  return out
}
