import { elegida, fechaTexto, type Eleccion, type Marcas, type Opcion, type Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import { recorrido, type Punto } from '../../../../supabase/functions/_shared/ruta'
import { nombreCiudad, type Ciudades } from './ciudades'
import { numerar } from './elecciones'

export interface Pin extends Punto {
  id: string
  titulo: string
  nota: string
  /** Lo que se lee en el pin; vacío, un punto pequeño. */
  rotulo: string
  /** Se ha elegido o forma parte del plan. Lo demás son alternativas. */
  va: boolean
  hotel?: boolean
  ciudad?: string
  o?: Opcion
  /** Lo que se cambia al elegirlo desde el mapa. */
  e?: Eleccion
}
export interface Vista { id: string; nombre: string; pines: Pin[]; linea: Punto[]; sin: string[] }

export const idPin = (e: Eleccion, o: Opcion) => `${e.id}|${o.id}`
const con = (o: Opcion): o is Opcion & Punto => o.lat !== null && o.lng !== null
const precio = (o: Opcion) => o.precio === null ? '' : `${Math.round(o.precio).toLocaleString('es-ES')} €`
const pin = (e: Eleccion, o: Opcion & Punto, x: Omit<Pin, 'id' | 'lat' | 'lng' | 'titulo' | 'o' | 'e'>): Pin => ({ id: idPin(e, o), lat: o.lat, lng: o.lng, titulo: o.titulo, o, e, ...x })

/** El viaje entero, los hoteles de cada ciudad y cada día. Lo que no trae coordenadas no se coloca: se dice en «sin». */
export function vistasDe(p: Propuesta, m: Marcas, queda: Propuesta, ciudades: Ciudades): Vista[] {
  const ruta = p.rutas.find(r => r.id === m.ruta) ?? p.rutas[0]
  const paradas = ruta?.noches.length ? ruta.noches.map(n => nombreCiudad(n.lugar)) : p.bases.map(b => nombreCiudad(b.lugar))
  const viaje: Vista = { id: 'viaje', nombre: 'Todo el viaje', pines: [], linea: [], sin: [] }
  paradas.forEach((c, i) => {
    const x = ciudades.get(c), ya = viaje.pines.find(y => y.titulo === c)
    if (!x) { if (!viaje.sin.includes(c)) viaje.sin.push(c); return }
    viaje.linea.push(x)
    if (ya) ya.rotulo += `·${i + 1}`
    else viaje.pines.push({ id: `ciudad|${c}`, ...x, titulo: c, nota: 'Parada de la ruta', rotulo: String(i + 1), va: true })
  })

  const dormir = p.bases.map((b): Vista => ({
    id: `dormir-${b.id}`, nombre: `Dormir en ${nombreCiudad(b.lugar)}`, linea: [], sin: b.opciones.filter(o => !con(o)).map(o => o.titulo),
    pines: b.opciones.filter(con).map(o => pin(b, o, { nota: `Alojamiento en ${b.lugar}`, rotulo: precio(o), va: elegida(b, m) === o, hotel: true, ciudad: nombreCiudad(b.lugar) })),
  }))

  const dias = queda.dias.map((d, i): Vista => {
    const v: Vista = { id: d.fecha, nombre: `Día ${i + 1}`, pines: [], linea: [], sin: [] }
    const camas = [-1, 0].map(n => { const f = new Date(Date.parse(`${d.fecha}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10); return p.bases.find(b => b.desde <= f && f < b.hasta) })
    const cama = (b: Propuesta['bases'][number] | undefined) => {
      const o = b && elegida(b, m)
      if (!b || !o || !con(o)) return
      v.linea.push(o)
      if (!v.pines.some(x => x.id === idPin(b, o))) v.pines.push(pin(b, o, { nota: `Alojamiento en ${b.lugar}`, rotulo: '', va: true, hotel: true, ciudad: nombreCiudad(b.lugar) }))
    }
    cama(camas[0])
    for (const t of numerar(recorrido(queda, d).tramos)) {
      const b = p.dias[i].bloques.find(x => x.id === t.bloque.id)!, o = t.bloque.opciones[0]
      // Un vuelo saldría en la otra punta del mundo y no se vería nada más.
      if (b.tipo === 'vuelo') continue
      if (con(o)) { v.pines.push(pin(b, o, { nota: [fechaTexto(d.fecha), b.hora].filter(Boolean).join(', '), rotulo: t.n ? String(t.n) : '', va: true })); v.linea.push(o) }
      else if (b.tipo === 'visita' || b.tipo === 'comida') v.sin.push(o.titulo)
      for (const x of b.opciones) if (x.id !== o.id && con(x)) v.pines.push(pin(b, x, { nota: `En vez de «${o.titulo}»`, rotulo: '', va: false }))
    }
    cama(camas[1])
    return v
  })

  // Con otra ruta, los días de esta propuesta ya no valen: solo se enseñan las ciudades.
  if (ruta === p.rutas[0]) for (const v of dias) for (const x of v.pines) if (x.va && !x.hotel && !viaje.pines.some(y => y.id === x.id)) viaje.pines.push({ ...x, rotulo: '' })
  return [viaje, ...dormir, ...dias].filter(v => v.pines.length > 0)
}

/** En qué vista está una opción concreta. */
export const vistaDe = (vs: Vista[], id: string) => vs.find(v => v.id !== 'viaje' && v.pines.some(x => x.id === id))
