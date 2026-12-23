// Qué ha cambiado entre una propuesta y la siguiente. Con cada versión nueva se
// guarda un resumen de la anterior (previa), y el panel compara.

import { fechaTexto, type Eleccion, type Opcion, type Pieza, type Previa, type Propuesta } from './propuesta.ts'

const llano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const ciudad = (l: string) => l.split(/[,(]/)[0].trim()
const cosa = (o: Opcion, hora: string | null = null) => ({ titulo: o.titulo, ficha: o.place_id, hora })
type Cosa = ReturnType<typeof cosa>
// La ficha puede llegar en la segunda versión: con que coincida una de las dos, es lo mismo.
const igual = (a: Cosa, b: Cosa) => (!!a.ficha && a.ficha === b.ficha) || llano(a.titulo) === llano(b.titulo)
const suma = (p: Propuesta) => Math.round(p.dinero.reduce((n, d) => n + d.importe, 0))
const etapas = (p: Propuesta) => p.rutas[0]?.noches.map(n => `${ciudad(n.lugar)} ${n.noches}`).join(', ') ?? ''

function piezas(p: Propuesta): Pieza[] {
  const de = (clave: string, e: Eleccion): Pieza => ({ clave, va: [cosa(e.opciones[0])], resto: e.opciones.slice(1).map(o => cosa(o)) })
  return [
    ...p.transportes.map(t => de(`t|${llano(t.titulo)}`, t)), ...p.bases.map(b => de(`b|${llano(ciudad(b.lugar))}|${b.desde}`, b)),
    ...p.dias.map((d): Pieza => ({ clave: `d|${d.fecha}`, va: d.bloques.map(b => cosa(b.opciones[0], b.hora)), resto: d.bloques.flatMap(b => b.opciones.slice(1).map(o => cosa(o))) })),
  ]
}
export const resumirPrevia = (p: Propuesta, version: number): Previa => ({ version, total: suma(p), etapas: etapas(p), desde: p.dias[0]?.fecha ?? '', hasta: p.dias[p.dias.length - 1]?.fecha ?? '', piezas: piezas(p) })

export interface Novedad { paso: string; dia?: string; titulo: string; texto: string }
export interface Novedades {
  lista: Novedad[]
  /** «idElección|idOpción» de lo que antes no estaba. */
  nuevas: Set<string>
  total: { antes: number; ahora: number } | null
}

const nombres = (xs: Cosa[]) => xs.map(x => `«${x.titulo}»`).join(', ')

export function novedades(p: Propuesta): Novedades {
  const a = p.previa, out: Novedades = { lista: [], nuevas: new Set(), total: null }
  if (!a) return out
  const antes = new Map(a.piezas.map(x => [x.clave, x]))
  if (suma(p) !== a.total) out.total = { antes: a.total, ahora: suma(p) }
  const desde = p.dias[0]?.fecha ?? '', hasta = p.dias[p.dias.length - 1]?.fecha ?? ''
  const otras = desde !== a.desde || hasta !== a.hasta, ruta = llano(etapas(p)) !== llano(a.etapas)
  if (otras) out.lista.push({ paso: 'fechas', titulo: 'Las fechas', texto: `Ahora van del ${fechaTexto(desde)} al ${fechaTexto(hasta)}. Antes, del ${fechaTexto(a.desde)} al ${fechaTexto(a.hasta)}.` })
  if (ruta) out.lista.push({ paso: 'ruta', titulo: 'La ruta y sus noches', texto: `Ahora: ${etapas(p)}. Antes: ${a.etapas}.` })

  const elige = (e: Eleccion, clave: string, paso: string, titulo: string) => {
    const x = antes.get(clave)
    if (!x) return
    const habia = [...x.va, ...x.resto], son = e.opciones.filter(o => !habia.some(h => igual(h, cosa(o))))
    for (const o of son) out.nuevas.add(`${e.id}|${o.id}`)
    const cambia = !igual(x.va[0], cosa(e.opciones[0])), mas = son.filter(o => !cambia || o !== e.opciones[0])
    const t = [cambia ? `Ahora recomienda «${e.opciones[0].titulo}», antes «${x.va[0].titulo}».` : '', mas.length ? `${mas.length === 1 ? 'Opción nueva' : 'Opciones nuevas'}: ${nombres(mas.map(o => cosa(o)))}.` : ''].filter(Boolean).join(' ')
    if (t) out.lista.push({ paso, titulo, texto: t })
  }
  for (const t of p.transportes) elige(t, `t|${llano(t.titulo)}`, 'vuelos', t.titulo)
  for (const b of p.bases) elige(b, `b|${llano(ciudad(b.lugar))}|${b.desde}`, `dormir-${b.id}`, `Dormir en ${ciudad(b.lugar)}`)

  // Con otra ruta u otras fechas se mueve todo: comparar día a día solo haría ruido.
  if (otras || ruta) { out.lista.push({ paso: 'dias', titulo: 'Los días', texto: 'Están organizados de nuevo. Míralos enteros.' }); return out }
  for (const d of p.dias) {
    const x = antes.get(`d|${d.fecha}`)
    if (!x) continue
    const va = d.bloques.map(b => cosa(b.opciones[0], b.hora)), habia = [...x.va, ...x.resto]
    for (const b of d.bloques) for (const o of b.opciones) if (!habia.some(h => igual(h, cosa(o)))) out.nuevas.add(`${b.id}|${o.id}`)
    const entra = va.filter(y => !x.va.some(h => igual(h, y))), sale = x.va.filter(y => !va.some(h => igual(h, y)))
    const mas = d.bloques.flatMap(b => b.opciones.slice(1)).map(o => cosa(o)).filter(y => !habia.some(h => igual(h, y)))
    const hora = !entra.length && !sale.length && va.some((y, i) => !x.va[i] || !igual(y, x.va[i]) || y.hora !== x.va[i].hora)
    const t = [entra.length ? `Entra ${nombres(entra)}.` : '', sale.length ? `Sale ${nombres(sale)}.` : '', mas.length ? `Para elegir: ${nombres(mas)}.` : '', hora ? 'Cambia el orden o las horas.' : ''].filter(Boolean).join(' ')
    if (t) out.lista.push({ paso: 'dias', dia: d.fecha, titulo: fechaTexto(d.fecha), texto: t })
  }
  return out
}
