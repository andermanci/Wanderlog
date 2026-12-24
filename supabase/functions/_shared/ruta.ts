// Comprueba con números que una propuesta está bien organizada: que da tiempo,
// que no se va y se vuelve, que no se repite zona otro día, que está abierto y
// que cabe en el dinero. Módulo PURO: los horarios se le pasan ya leídos.

import { cuentas, type Contestado, type Trato } from './tripRequest.ts'
import { aplicar, elegida, fechaTexto, masDias, SIN_MARCAS, type Aviso, type Bloque, type Dia, type Marcas, type Propuesta } from './propuesta.ts'

export interface Punto { lat: number; lng: number }
/** Horario habitual de Google. dia: 0 = domingo. Sin «cierra», abierto siempre. */
export interface Horario { cerrado: boolean; periodos: { dia: number; abre: number; cierraDia?: number; cierra?: number }[]; sitio?: Punto; nombre?: string }

const rad = (g: number) => g * Math.PI / 180
/** Kilómetros por la calle, aproximados: línea recta y un 30 % más. */
export function km(a: Punto, b: Punto): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h))) * 1.3
}
export const A_PIE = 1.6
/** Minutos de un sitio a otro cuando nadie los ha comprobado: a pie, por ciudad o por carretera. */
export const minutosDe = (d: number) => Math.round(d <= A_PIE ? d / 4.5 * 60 : d <= 25 ? 12 + d * 2.6 : 40 + d * 0.95)

const sitio = (o: { lat: number | null; lng: number | null } | null): Punto | null => o && o.lat !== null && o.lng !== null ? { lat: o.lat, lng: o.lng } : null
const enMin = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3))
const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`
const seMueve = (b: Bloque) => b.tipo === 'traslado' || b.tipo === 'vuelo'

export interface Tramo { bloque: Bloque; punto: Punto | null; km: number | null; minutos: number | null }

const dormidoEn = (p: Propuesta, noche: string, m: Marcas) => {
  const b = p.bases.find(x => x.desde <= noche && noche < x.hasta)
  return b ? sitio(elegida(b, m)) : null
}

/** El día en orden, con lo que hay de cada cosa a la siguiente. Empieza en el alojamiento de la noche anterior. */
export function recorrido(p: Propuesta, d: Dia, m: Marcas = SIN_MARCAS): { tramos: Tramo[]; vuelta: number | null; aPie: number } {
  let aqui = dormidoEn(p, masDias(d.fecha, -1), m), aPie = 0
  const tramos: Tramo[] = []
  for (const b of d.bloques) {
    const o = elegida(b, m)
    if (!o) continue
    const punto = sitio(o), dist = aqui && punto && !seMueve(b) ? km(aqui, punto) : null
    if (dist !== null && dist <= A_PIE) aPie += dist
    tramos.push({ bloque: b, punto, km: dist, minutos: seMueve(b) ? null : b.traslado ?? (dist === null ? null : minutosDe(dist)) })
    if (punto || seMueve(b)) aqui = punto
  }
  const cama = dormidoEn(p, d.fecha, m), vuelta = aqui && cama ? km(aqui, cama) : null
  if (vuelta !== null && vuelta <= A_PIE) aPie += vuelta
  return { tramos, vuelta, aPie }
}

const largo = (pts: Punto[]) => pts.slice(1).reduce((n, x, i) => n + km(pts[i], x), 0)

/** El mejor orden moviendo solo lo que se puede mover, a base de cambios que acortan. */
export function mejorOrden<T extends { punto: Punto; fijo: boolean }>(xs: T[], ini: Punto | null, fin: Punto | null): { orden: T[]; antes: number; ahora: number } {
  const coste = (o: T[]) => largo([...(ini ? [ini] : []), ...o.map(x => x.punto), ...(fin ? [fin] : [])])
  let orden = [...xs], mejor = coste(orden)
  const antes = mejor
  const libres = xs.map((x, i) => x.fijo ? -1 : i).filter(i => i >= 0)
  for (let sigue = true, vueltas = 0; sigue && vueltas < 50; vueltas++) {
    sigue = false
    for (let i = 0; i < libres.length; i++) for (let j = i + 1; j < libres.length; j++) {
      for (const invertir of [false, true]) {
        const o = [...orden]
        if (invertir) { const tramo = libres.slice(i, j + 1), v = tramo.map(k => orden[k]).reverse(); tramo.forEach((k, n) => { o[k] = v[n] }) }
        else [o[libres[i]], o[libres[j]]] = [o[libres[j]], o[libres[i]]]
        const c = coste(o)
        if (c < mejor - 0.01) { orden = o; mejor = c; sigue = true }
      }
    }
  }
  return { orden, antes, ahora: mejor }
}

export interface Contexto {
  ritmo: string; andar: string; madrugar: string
  /** Lo que queda para el viaje; null si no ha dicho presupuesto. */
  paraViaje: number | null
  /** Fechas cerradas por el cliente, o null si son flexibles. */
  exactas: { desde: string; hasta: string } | null
  noches: number
  /** Han dicho que no pueden moverse de esas fechas. */
  fechasCerradas: boolean
}
export function contexto(r: Contestado, trato?: Trato): Contexto {
  const n = cuentas(r, trato)
  return {
    ritmo: r.ritmo, andar: r.andar, madrugar: r.madrugar, paraViaje: n.paraViaje, noches: n.dias - 1,
    exactas: r.fechasModo === 'exactas' ? { desde: r.desde, hasta: r.hasta } : null, fechasCerradas: r.flexible === 'no',
  }
}
const MAX_VISITAS: Record<string, number> = { tranquilo: 3, equilibrado: 5, intenso: 8 }
const MAX_A_PIE: Record<string, number> = { poco: 4, normal: 8, mucho: 15 }

/** Pone las coordenadas de lo que solo trae su ficha de Google. */
export function situar(p: Propuesta, horarios: Map<string, Horario>): void {
  for (const b of p.dias.flatMap(d => d.bloques)) {
    if (seMueve(b)) continue
    for (const o of b.opciones) {
      const s = o.place_id && !sitio(o) ? horarios.get(o.place_id)?.sitio : undefined
      if (s) { o.lat = s.lat; o.lng = s.lng }
    }
  }
}

export function comprobar(p: Propuesta, c: Contexto, horarios: Map<string, Horario> = new Map()): Aviso[] {
  const out: Aviso[] = []
  const di = (nivel: Aviso['nivel'], fecha: string | null, texto: string) => { out.push({ nivel, fecha, texto }) }
  const m = SIN_MARCAS
  if (!p.dias.length) { di('grave', null, 'No hay ningún día.'); return out }

  // --- Calendario y alojamiento
  const ini = p.dias[0].fecha, fin = p.dias[p.dias.length - 1].fecha, hay = new Set(p.dias.map(d => d.fecha))
  for (let f = ini; f < fin; f = masDias(f, 1)) {
    if (!hay.has(f)) di('grave', f, 'Falta este día en la propuesta.')
    if (!p.bases.some(b => b.desde <= f && f < b.hasta)) di('leve', f, 'No hay alojamiento para esta noche. Si se pasa viajando, dilo en el día.')
  }
  if (c.exactas && (ini !== c.exactas.desde || fin !== c.exactas.hasta)) di('grave', null, `El cliente viaja del ${c.exactas.desde} al ${c.exactas.hasta} y los días van del ${ini} al ${fin}.`)
  if (!c.exactas && p.dias.length !== c.noches + 1) di('leve', null, `Pide ${c.noches} noches y la propuesta tiene ${p.dias.length - 1}.`)
  const orden = [...p.bases].sort((a, b) => a.desde.localeCompare(b.desde))
  orden.forEach((b, i) => {
    const s = orden[i + 1]
    if (s && s.desde < b.hasta) di('grave', s.desde, `Se pisan los alojamientos de ${b.lugar} y ${s.lugar}.`)
    if (i > 1 && b.lugar !== orden[i - 1].lugar && orden.slice(0, i - 1).some(x => x.lugar === b.lugar && x.desde > ini)) di('leve', b.desde, `Se vuelve a dormir en ${b.lugar}. ¿Se puede juntar para no deshacer camino?`)
  })
  const cortas = orden.filter(b => Date.parse(b.hasta) - Date.parse(b.desde) === 86400000 && b.desde > ini && b.hasta < fin)
  if (cortas.length > 1) di('leve', null, `Hay ${cortas.length} alojamientos de una sola noche a mitad de viaje (${cortas.map(b => b.lugar).join(', ')}): mucho hacer y deshacer maletas.`)

  // --- Cada día
  const visitas: { fecha: string; titulo: string; punto: Punto; place: string | null; base: Punto | null }[] = []
  const flojos = new Map<string, string[]>()
  let madrugones = 0
  for (const d of p.dias) {
    const { tramos, aPie } = recorrido(p, d, m)
    const manana = dormidoEn(p, masDias(d.fecha, -1), m), noche = dormidoEn(p, d.fecha, m)
    const semana = new Date(`${d.fecha}T00:00:00Z`).getUTCDay()
    if (!d.bloques.length) { di('grave', d.fecha, 'El día está vacío.'); continue }

    let reloj: number | null = null
    for (const t of tramos) {
      const b = t.bloque, o = b.opciones[0], h = b.hora ? enMin(b.hora) : null
      const llega: number | null = reloj === null ? null : reloj + (t.minutos ?? 0)
      // Con minutos estimados se perdona un cuarto de hora; comprobados, cinco minutos.
      if (h !== null && llega !== null && llega > h + (b.traslado === null ? 15 : 5)) {
        di('grave', d.fecha, `No da tiempo a llegar a «${o.titulo}» a las ${b.hora}: se llega sobre las ${hhmm(llega)}${t.km ? ` (${t.km.toFixed(1)} km desde lo anterior)` : ''}.`)
      }
      if (h !== null && llega !== null && h - llega > 180 && b.tipo !== 'libre') di('leve', d.fecha, `Quedan ${Math.round((h - llega) / 60)} horas sin nada antes de «${o.titulo}».`)
      const empieza: number | null = h ?? llega
      // Tras un vuelo o un traslado largo la hora local puede ser otra.
      reloj = b.tipo === 'vuelo' ? null : empieza === null ? null : empieza + (b.minutos ?? 0)

      if (b.tipo === 'visita' && !t.punto) di('leve', d.fecha, `«${o.titulo}» no tiene ubicación, así que no se puede comprobar su recorrido.`)
      if (b.tipo === 'comida' && !t.punto) di('grave', d.fecha, `«${o.titulo}» no tiene ubicación. Elige un sitio concreto y búscalo con buscar_lugar: hacen falta su place_id y sus coordenadas.`)
      const g = o.place_id ? horarios.get(o.place_id) : undefined
      if (g && !seMueve(b)) {
        if (g.cerrado) di('grave', d.fecha, `Google da «${o.titulo}» por cerrado, de forma temporal o definitiva.`)
        if (g.sitio && t.punto && km(g.sitio, t.punto) > 0.8) di('grave', d.fecha, `Las coordenadas de «${o.titulo}» están a ${km(g.sitio, t.punto).toFixed(1)} km de donde lo sitúa Google (${g.nombre ?? 'mismo place_id'}).`)
        const abierto = g.periodos.some(x => x.cierra === undefined)
        if (g.periodos.length && !abierto && !g.cerrado) {
          const hoy = g.periodos.filter(x => x.dia === semana)
          if (!hoy.length) di('grave', d.fecha, `«${o.titulo}» cierra los ${fechaTexto(d.fecha).split(' ')[0].replace(/o$/, 'os')}.`)
          else if (empieza !== null) {
            const sale = empieza + (b.minutos ?? 0), cierra = (x: typeof hoy[number]) => x.cierra! + (x.cierraDia !== x.dia ? 1440 : 0)
            if (!hoy.some(x => empieza >= x.abre - 5 && sale <= cierra(x) + 10)) {
              di('grave', d.fecha, `«${o.titulo}» va de ${hhmm(empieza)} a ${hhmm(sale)} y ese día abre ${hoy.map(x => `de ${hhmm(x.abre)} a ${hhmm(cierra(x))}`).join(' y ')}.`)
            }
          }
        }
      }
      if (b.tipo === 'visita' && t.punto) visitas.push({ fecha: d.fecha, titulo: o.titulo, punto: t.punto, place: o.place_id, base: noche ?? manana })
    }

    // Orden del día: solo cuando no hay un traslado largo por medio.
    const viaja = tramos.some(t => seMueve(t.bloque))
    const conSitio = tramos.filter((t): t is Tramo & { punto: Punto } => !!t.punto).map(t => ({ punto: t.punto, fijo: t.bloque.fija || t.bloque.tipo === 'comida', titulo: t.bloque.opciones[0].titulo }))
    if (!viaja && conSitio.length > 2) {
      const r = mejorOrden(conSitio, manana, noche)
      if (r.antes - r.ahora > 1.5 && r.antes > r.ahora * 1.25) {
        di('grave', d.fecha, `Se da un rodeo: ${r.antes.toFixed(1)} km, y en este orden serían ${r.ahora.toFixed(1)}: ${r.orden.map(x => x.titulo).join(' → ')}.`)
      }
    }

    // Carga del día
    const vis = tramos.filter(t => t.bloque.tipo === 'visita'), min = vis.reduce((n, t) => n + (t.bloque.minutos ?? 60), 0)
    if (vis.length > (MAX_VISITAS[c.ritmo] ?? 5)) di('leve', d.fecha, `${vis.length} visitas son muchas para el ritmo que piden.`)
    if (aPie > (MAX_A_PIE[c.andar] ?? 8)) di('leve', d.fecha, `Se andan unos ${aPie.toFixed(1)} km solo entre sitios, más de lo que piden.`)
    const primera = d.bloques.find(b => b.hora)
    if (primera?.hora && enMin(primera.hora) < 480) {
      madrugones++
      if (enMin(primera.hora) < 300) di('leve', d.fecha, `Empieza a las ${primera.hora}. ¿No hay otra forma?`)
      if (c.madrugar === 'no') di('leve', d.fecha, `Empieza a las ${primera.hora} y prefieren no madrugar.`)
    }
    // Una sola cosa por la mañana y nada más también es un día a medias.
    const pobre = c.ritmo === 'tranquilo' ? min < 60 : min < 150 || (vis.length === 1 && min < 300)
    if (!viaja && pobre) {
      const b = p.bases.find(x => x.desde <= d.fecha && d.fecha < x.hasta)?.lugar ?? '?'
      flojos.set(b, [...(flojos.get(b) ?? []), d.fecha])
    }
  }
  for (const [lugar, fs] of flojos) {
    if (fs.length > 1) di('grave', fs[0], `En ${lugar} hay ${fs.length} días casi sin nada (${fs.map(f => Number(f.slice(8))).join(', ')}): sobran noches ahí. Repártelas o llénalas con algo que merezca la pena.`)
    else di('leve', fs[0], `Día casi vacío en ${lugar}.`)
  }
  if (c.madrugar === 'a_veces' && madrugones > Math.ceil(p.dias.length / 3)) di('leve', null, `Se madruga ${madrugones} días, y solo quieren hacerlo alguno.`)

  // --- Entre días: volver a la misma zona
  const dicho = new Set<string>()
  for (let i = 0; i < visitas.length; i++) for (let j = i + 1; j < visitas.length; j++) {
    const a = visitas[i], b = visitas[j]
    if (a.fecha === b.fecha) continue
    const dist = km(a.punto, b.punto)
    if ((a.place && a.place === b.place) || (dist < 0.1 && a.titulo.toLowerCase() === b.titulo.toLowerCase())) {
      di('grave', b.fecha, `«${b.titulo}» ya está el ${fechaTexto(a.fecha)}.`)
      continue
    }
    // Alrededor del alojamiento es normal pasar todos los días.
    const lejos = (v: typeof a) => !v.base || km(v.base, v.punto) > 1.5
    const par = `${a.fecha}|${b.fecha}`
    if (dist < 0.7 && lejos(a) && lejos(b) && !dicho.has(par)) {
      dicho.add(par)
      di('grave', b.fecha, `Se vuelve a la misma zona: «${b.titulo}» está a ${Math.round(dist * 1000)} m de «${a.titulo}», del ${fechaTexto(a.fecha)}. Júntalas en un día.`)
    }
  }

  // --- Dinero
  const suma = p.dinero.reduce((n, x) => n + x.importe, 0)
  if (!p.dinero.length) di('grave', null, 'Faltan las cuentas.')
  else if (c.paraViaje !== null) {
    if (suma > c.paraViaje) di('grave', null, `Cuesta ${Math.round(suma)} € y quedan ${c.paraViaje} € para el viaje.`)
    else if (suma > c.paraViaje * 0.93) di('leve', null, `Cuesta ${Math.round(suma)} € de ${c.paraViaje} €: casi no queda margen para imprevistos.`)
  }

  // --- Que haya de verdad entre qué elegir
  if (p.rutas.length < 2) di('leve', null, 'Solo hay una ruta. Compara al menos otra manera de hacer el viaje, o explica por qué no la hay.')
  if (!c.fechasCerradas && p.fechas.length < 2) di('leve', null, 'No hay otras fechas con su precio. Compara al menos unos días antes o después y unas semanas más tarde.')
  if (p.dias.length > 4 && !p.dias.some(d => d.bloques.some(b => b.opciones.some(o => o.en_vez_de)))) di('leve', null, 'No hay ninguna alternativa con menos gente a los sitios más famosos. Búscalas y marca «en_vez_de», o explica por qué aquí no hacen falta.')
  if (p.dias.length > 2 && !p.dias.some(d => d.bloques.some(b => b.opciones.length > 1))) di('leve', null, 'Ningún día da a elegir entre dos planes.')
  return out
}

/** Los avisos que aparecen en los días al elegir algo distinto de lo recomendado. */
export function avisosNuevos(p: Propuesta, m: Marcas, c: Contexto, horarios?: Map<string, Horario>, base = comprobar(p, c, horarios)): Aviso[] {
  const ya = new Set(base.map(a => `${a.fecha} ${a.texto}`))
  return comprobar(aplicar(p, m), c, horarios).filter(a => a.fecha && !ya.has(`${a.fecha} ${a.texto}`))
}

/** Los blogs de viajeros son la fuente principal de ideas. Dos artículos de la misma web cuentan como uno. */
export const BLOGS = 3
export function faltanBlogs(p: Propuesta): Aviso[] {
  const n = new Set(p.fuentes.filter(f => f.tipo === 'blog').map(f => new URL(f.url).hostname.replace(/^www\./, ''))).size
  if (n >= BLOGS) return []
  return [{ nivel: 'grave', fecha: null, texto: `${n === 0 ? 'No hay ningún blog de viajeros' : n === 1 ? 'Solo hay un blog de viajeros' : `Solo hay ${n} blogs de viajeros`} entre las fuentes: hacen falta al menos ${BLOGS} distintos, leídos de verdad.` }]
}

/** Quien elige quiere comparar: con dos o tres hoteles por sitio no hay donde escoger. */
export const HOTELES = 6
export function faltanHoteles(p: Propuesta, reservado: string[]): Aviso[] {
  if (reservado.includes('alojamiento')) return []
  return p.bases.filter(b => b.opciones.length < HOTELES).map(b => ({
    nivel: 'grave', fecha: null, texto: `${b.lugar}: ${b.opciones.length === 1 ? 'solo hay un alojamiento' : `solo hay ${b.opciones.length} alojamientos`} para elegir. Busca al menos ${HOTELES}, de precios y estilos distintos.`,
  }))
}

/** Lo recomendado y, además, que cada alternativa de los días también cabe si se elige. */
export function comprobarTodo(p: Propuesta, c: Contexto, horarios: Map<string, Horario> = new Map()): Aviso[] {
  const base = comprobar(p, c, horarios), out = [...base]
  for (const b of p.dias.flatMap(d => d.bloques)) for (const o of b.opciones.slice(1)) {
    const m = { ...SIN_MARCAS, elige: { [b.id]: o.id } }
    for (const a of avisosNuevos(p, m, c, horarios, base)) if (a.nivel === 'grave') out.push({ ...a, texto: `Si se elige «${o.titulo}»: ${a.texto}` })
  }
  return out
}
