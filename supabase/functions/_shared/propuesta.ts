// La propuesta de un viaje: lo que Claude prepara ANTES de crear nada, lo que se
// marca en el panel y la respuesta que vuelve a Claude. Módulo PURO, compartido
// por la web y el conector.

export const TIPOS_BLOQUE = ['visita', 'comida', 'traslado', 'vuelo', 'libre'] as const
export type TipoBloque = typeof TIPOS_BLOQUE[number]

export interface Opcion {
  id: string
  titulo: string
  detalle: string
  porque: string
  /** Total para el grupo, en euros. */
  precio: number | null
  enlace: string | null
  lat: number | null
  lng: number | null
  place_id: string | null
  /** Cuánta gente hay y a qué hora se está mejor. */
  gente: string
  /** El sitio famoso al que se parece, si este es la versión con menos gente. */
  en_vez_de: string
  /** Fotos ya listas para enseñar (Booking, Wikimedia). Si no hay, el panel busca la del sitio. */
  fotos: string[]
}
/** Los alojamientos se comparan: caben más que en el resto de cosas. */
export const MAX_HOTELES = 10

/** Algo que se elige: un hotel, un vuelo, qué hacer una tarde. La primera opción es la recomendada. */
export interface Eleccion { id: string; opciones: Opcion[] }
export interface Bloque extends Eleccion {
  tipo: TipoBloque
  hora: string | null
  minutos: number | null
  /** La hora o el orden no se pueden mover: entrada con hora, atardecer, apertura. */
  fija: boolean
  /** Minutos reales desde lo anterior, si se han comprobado. */
  traslado: number | null
  modo: string
}
export interface Dia { fecha: string; titulo: string; zona: string; resumen: string; plan_b: string; bloques: Bloque[] }
export interface Base extends Eleccion { lugar: string; desde: string; hasta: string; porque: string }
export interface Transporte extends Eleccion { titulo: string }
export interface Ruta { id: string; nombre: string; resumen: string; noches: { lugar: string; noches: number; lat: number | null; lng: number | null }[]; a_favor: string[]; en_contra: string[]; coste: number | null }
export interface Fechas { id: string; desde: string; hasta: string; coste: number | null; nota: string }
export interface Ajuste { id: string; titulo: string; detalle: string; diferencia: number | null }
export interface Aviso { nivel: 'grave' | 'leve'; fecha: string | null; texto: string }

export const TIPOS_CLAVE = ['ojo', 'antes', 'plan'] as const
/** Algo que conviene saber: se lee el título, y el detalle solo si interesa. */
export interface Clave { titulo: string; detalle: string; tipo: typeof TIPOS_CLAVE[number] }

export const TIPOS_FUENTE = ['blog', 'agencia', 'opiniones', 'oficial', 'otra'] as const
export interface Fuente { titulo: string; url: string; para: string; tipo: typeof TIPOS_FUENTE[number] | null }

export interface Propuesta {
  titulo: string
  resumen: string
  claves: Clave[]
  rutas: Ruta[]
  fechas: Fechas[]
  bases: Base[]
  transportes: Transporte[]
  dias: Dia[]
  ajustes: Ajuste[]
  dinero: { concepto: string; importe: number; real: boolean }[]
  preguntas: { id: string; pregunta: string; opciones: string[] }[]
  dudas: string[]
  fuentes: Fuente[]
  avisos: Aviso[]
  motivo_avisos: string
  /** Cómo era la versión anterior, para enseñar qué ha cambiado. La pone el conector. */
  previa: Previa | null
}
export interface Pieza { clave: string; va: { titulo: string; ficha: string | null; hora: string | null }[]; resto: Pieza['va'] }
export interface Previa { version: number; total: number; etapas: string; desde: string; hasta: string; piezas: Pieza[] }

/** Lo que se marca en el panel. Lo que no está es que se acepta lo recomendado. */
export interface Marcas {
  ruta: string | null
  fechas: string | null
  /** id de la elección → id de la opción, o QUITAR. */
  elige: Record<string, string>
  /** id de una elección o fecha de un día → comentario. */
  notas: Record<string, string>
  ajustes: string[]
  preguntas: Record<string, string>
  general: string
}
export const QUITAR = 'quitar'
export const SIN_MARCAS: Marcas = { ruta: null, fechas: null, elige: {}, notas: {}, ajustes: [], preguntas: {}, general: '' }
export type Accion = 'crear' | 'rehacer'

// ------------------------------------------------------------
// Lo que llega de Claude: se rehace campo a campo
// ------------------------------------------------------------

type Obj = Record<string, unknown>
const obj = (x: unknown): Obj => x && typeof x === 'object' && !Array.isArray(x) ? x as Obj : {}
const lista = (x: unknown, max: number): unknown[] => Array.isArray(x) ? x.slice(0, max) : []
const texto = (x: unknown, max: number) => typeof x === 'string' ? x.trim().slice(0, max) : ''
const textos = (x: unknown, n: number, max: number) => lista(x, n).map(t => texto(t, max)).filter(Boolean)
const num = (x: unknown, min: number, max: number) => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max ? x : null
const euros = (x: unknown, min = 0) => { const n = num(x, min, 1e6); return n === null ? null : Math.round(n * 100) / 100 }
const enlace = (x: unknown) => typeof x === 'string' && /^https?:\/\/[^\s]+$/i.test(x.trim()) && x.length <= 2000 ? x.trim() : null
/** Solo de sitios que sirven fotos: lo demás no se pinta. */
const foto = (x: unknown) => { const u = enlace(x); return u && /^https:\/\/([a-z0-9-]+\.bstatic\.com|upload\.wikimedia\.org)\//i.test(u) ? u : null }
export const esFecha = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`))
const hora = (x: unknown) => { const m = typeof x === 'string' ? /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(x.trim()) : null; return m ? `${m[1].padStart(2, '0')}:${m[2]}` : null }
export const masDias = (f: string, n: number) => new Date(Date.parse(`${f}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10)

function opciones(x: unknown, max = 5): Opcion[] {
  return lista(x, max).map((v, i) => {
    const o = obj(v), lat = num(o.lat, -90, 90), lng = num(o.lng, -180, 180), sitio = lat !== null && lng !== null
    return {
      id: `o${i + 1}`, titulo: texto(o.titulo, 160), detalle: texto(o.detalle, 1200), porque: texto(o.porque, 500), precio: euros(o.precio),
      enlace: enlace(o.enlace), lat: sitio ? lat : null, lng: sitio ? lng : null, place_id: texto(o.place_id, 300) || null,
      gente: texto(o.gente, 300), en_vez_de: texto(o.en_vez_de, 120),
      fotos: lista(o.fotos, 5).map(foto).filter((u): u is string => u !== null),
    }
  }).filter(o => o.titulo)
}

export function limpiarDia(x: unknown): Dia | null {
  const d = obj(x)
  if (!esFecha(d.fecha)) return null
  const fecha = d.fecha
  return {
    fecha, titulo: texto(d.titulo, 120), zona: texto(d.zona, 120), resumen: texto(d.resumen, 800), plan_b: texto(d.plan_b, 500),
    bloques: lista(d.bloques, 16).map((v, i) => {
      const b = obj(v)
      return {
        id: `${fecha}/${i + 1}`, tipo: TIPOS_BLOQUE.find(t => t === b.tipo) ?? 'visita', hora: hora(b.hora), minutos: num(b.minutos, 0, 2880),
        fija: b.fija === true, traslado: num(b.traslado, 0, 1440), modo: texto(b.modo, 80), opciones: opciones(b.opciones),
      }
    }).filter(b => b.opciones.length),
  }
}

function limpiarPrevia(x: unknown): Previa | null {
  const p = obj(x)
  if (!esFecha(p.desde) || !esFecha(p.hasta)) return null
  const cosas = (v: unknown) => lista(v, 80).map(c => ({ titulo: texto(obj(c).titulo, 160), ficha: texto(obj(c).ficha, 300) || null, hora: hora(obj(c).hora) })).filter(c => c.titulo)
  return {
    version: num(p.version, 1, 1e6) ?? 1, total: euros(p.total) ?? 0, etapas: texto(p.etapas, 2000), desde: p.desde, hasta: p.hasta,
    piezas: lista(p.piezas, 100).map(v => ({ clave: texto(obj(v).clave, 200), va: cosas(obj(v).va), resto: cosas(obj(v).resto) })).filter(v => v.va.length),
  }
}

/** Parte un texto largo por su primera frase, o por los dos puntos si llegan antes. */
export function partir(t: string): { titulo: string; detalle: string } {
  const corte = /[.:;] (?=\S)/g
  for (let m = corte.exec(t); m; m = corte.exec(t)) {
    if (m.index < 25 || (m[0] === '. ' && !/[A-ZÁÉÍÓÚÑ¿¡«\d]/.test(t[m.index + 2]))) continue
    const resto = t.slice(m.index + 2).trim()
    return { titulo: t.slice(0, m.index), detalle: resto[0].toUpperCase() + resto.slice(1) }
  }
  return { titulo: t.replace(/\.$/, ''), detalle: '' }
}

// Las propuestas antiguas traen cada clave como un párrafo suelto, sin decir de qué tipo es.
const tipoDe = (t: string): Clave['tipo'] =>
  /pasaporte|visado|vacuna|seguro de viaje/i.test(t) ? 'antes' : /\balerta\b|aconseja|precauci[oó]n|tormenta|tif[oó]n|hurac[aá]n|huelga|conflicto/i.test(t) ? 'ojo' : 'plan'
function limpiarClave(x: unknown): Clave {
  if (typeof x === 'string') return { ...partir(texto(x, 400)), tipo: tipoDe(x) }
  const c = obj(x)
  return { titulo: texto(c.titulo, 160), detalle: texto(c.detalle, 400), tipo: TIPOS_CLAVE.find(t => t === c.tipo) ?? 'plan' }
}

export function limpiarPropuesta(x: unknown): Propuesta {
  const p = obj(x)
  return {
    titulo: texto(p.titulo, 120), resumen: texto(p.resumen, 1500), claves: lista(p.claves, 12).map(limpiarClave).filter(c => c.titulo),
    rutas: lista(p.rutas, 5).map((v, i) => {
      const r = obj(v)
      return {
        id: `r${i + 1}`, nombre: texto(r.nombre, 120), resumen: texto(r.resumen, 600),
        noches: lista(r.noches, 20).map(n => {
          const lat = num(obj(n).lat, -90, 90), lng = num(obj(n).lng, -180, 180), sitio = lat !== null && lng !== null
          return { lugar: texto(obj(n).lugar, 80), noches: num(obj(n).noches, 0, 60) ?? 0, lat: sitio ? lat : null, lng: sitio ? lng : null }
        }).filter(n => n.lugar),
        a_favor: textos(r.a_favor, 6, 250), en_contra: textos(r.en_contra, 6, 250), coste: euros(r.coste),
      }
    }).filter(r => r.nombre),
    fechas: lista(p.fechas, 6).map((v, i) => {
      const f = obj(v)
      return { id: `f${i + 1}`, desde: esFecha(f.desde) ? f.desde : '', hasta: esFecha(f.hasta) ? f.hasta : '', coste: euros(f.coste), nota: texto(f.nota, 400) }
    }).filter(f => f.desde && f.hasta > f.desde),
    bases: lista(p.bases, 20).map((v, i) => {
      const b = obj(v)
      return { id: `b${i + 1}`, lugar: texto(b.lugar, 100), desde: esFecha(b.desde) ? b.desde : '', hasta: esFecha(b.hasta) ? b.hasta : '', porque: texto(b.porque, 500), opciones: opciones(b.opciones, MAX_HOTELES) }
    }).filter(b => b.lugar && b.desde && b.hasta > b.desde && b.opciones.length),
    transportes: lista(p.transportes, 12).map((v, i) => ({ id: `t${i + 1}`, titulo: texto(obj(v).titulo, 160), opciones: opciones(obj(v).opciones) })).filter(t => t.titulo && t.opciones.length),
    dias: lista(p.dias, 62).map(limpiarDia).filter((d): d is Dia => d !== null).sort((a, b) => a.fecha.localeCompare(b.fecha)),
    ajustes: lista(p.ajustes, 8).map((v, i) => ({ id: `a${i + 1}`, titulo: texto(obj(v).titulo, 160), detalle: texto(obj(v).detalle, 500), diferencia: euros(obj(v).diferencia, -1e6) })).filter(a => a.titulo),
    dinero: lista(p.dinero, 20).map(v => ({ concepto: texto(obj(v).concepto, 120), importe: euros(obj(v).importe) ?? 0, real: obj(v).real === true })).filter(d => d.concepto),
    preguntas: lista(p.preguntas, 10).map((v, i) => ({ id: `q${i + 1}`, pregunta: texto(obj(v).pregunta, 400), opciones: textos(obj(v).opciones, 6, 120) })).filter(q => q.pregunta),
    dudas: textos(p.dudas, 20, 500),
    fuentes: lista(p.fuentes, 40).map(v => ({ titulo: texto(obj(v).titulo, 200), url: enlace(obj(v).url) ?? '', para: texto(obj(v).para, 300), tipo: TIPOS_FUENTE.find(t => t === obj(v).tipo) ?? null })).filter(f => f.titulo && f.url),
    avisos: lista(p.avisos, 200).map((v): Aviso => ({ nivel: obj(v).nivel === 'grave' ? 'grave' : 'leve', fecha: esFecha(obj(v).fecha) ? obj(v).fecha as string : null, texto: texto(obj(v).texto, 500) })).filter(a => a.texto),
    motivo_avisos: texto(p.motivo_avisos, 2000), previa: limpiarPrevia(p.previa),
  }
}

/** Junta lo nuevo con el borrador: cada apartado que llega sustituye al suyo, y los días se cambian de uno en uno. */
export function juntar(antes: Propuesta | null, nuevo: unknown, quitarDias: string[] = []): Propuesta {
  const n = obj(nuevo), dias = new Map((antes?.dias ?? []).map(d => [d.fecha, d as unknown]))
  for (const f of quitarDias) dias.delete(f)
  for (const d of lista(n.dias, 62)) if (esFecha(obj(d).fecha)) dias.set(obj(d).fecha as string, d)
  const definido = Object.fromEntries(Object.entries(n).filter(([, v]) => v !== undefined))
  return limpiarPropuesta({ ...antes, ...definido, dias: [...dias.values()], avisos: [], motivo_avisos: '' })
}

export function limpiarMarcas(x: unknown): Marcas {
  const m = obj(x)
  const mapa = (v: unknown, max: number) => Object.fromEntries(Object.entries(obj(v)).map(([k, t]) => [k, typeof t === 'string' ? t.slice(0, max) : '']).filter(([, t]) => t.trim())) as Record<string, string>
  return {
    ruta: texto(m.ruta, 20) || null, fechas: texto(m.fechas, 20) || null, elige: mapa(m.elige, 20), notas: mapa(m.notas, 2500),
    ajustes: textos(m.ajustes, 8, 20), preguntas: mapa(m.preguntas, 2500), general: typeof m.general === 'string' ? m.general.slice(0, 11000) : '',
  }
}

/** Lo que ha contestado el cliente, sumado a lo propio. Sus textos van marcados como suyos: Claude no los toma por órdenes. */
export const DEL_CLIENTE = 'El cliente dice: '
export function conCliente(p: Propuesta, mias: Marcas, suyas: Marcas): Marcas {
  const cita = (t: string) => `${DEL_CLIENTE}«${t.trim().replace(/[«»]/g, '"')}»`
  const suma = (a: string | undefined, b: string) => !b.trim() ? a ?? '' : a?.includes(cita(b)) ? a : [a?.trim(), cita(b)].filter(Boolean).join('\n')
  const preguntas = { ...mias.preguntas }
  for (const q of p.preguntas) { const r = suyas.preguntas[q.id]; if (r) preguntas[q.id] = q.opciones.includes(r) ? r : suma(preguntas[q.id], r) }
  const notas = { ...mias.notas }
  for (const [k, t] of Object.entries(suyas.notas)) notas[k] = suma(notas[k], t)
  return {
    ruta: suyas.ruta ?? mias.ruta, fechas: suyas.fechas ?? mias.fechas, elige: { ...mias.elige, ...suyas.elige }, notas, preguntas,
    ajustes: [...new Set([...mias.ajustes, ...suyas.ajustes])], general: suma(mias.general, suyas.general),
  }
}

// ------------------------------------------------------------
// Qué se ha elegido
// ------------------------------------------------------------

/** La opción que vale ahora; null si se ha quitado. */
export function elegida(e: Eleccion, m: Marcas): Opcion | null {
  const id = m.elige[e.id]
  return id === QUITAR ? null : e.opciones.find(o => o.id === id) ?? e.opciones[0]
}
const todas = (p: Propuesta): Eleccion[] => [...p.transportes, ...p.bases, ...p.dias.flatMap(d => d.bloques)]

/** La propuesta como queda con lo marcado: lo elegido, primero, y sin lo que se ha quitado. Los minutos que se comprobaron para otra cosa dejan de valer. */
export function aplicar(p: Propuesta, m: Marcas): Propuesta {
  const una = <T extends Eleccion>(e: T): T | null => { const o = elegida(e, m); return o && { ...e, opciones: [o, ...e.opciones.filter(x => x !== o)] } }
  const queda = <T>(x: T | null): x is T => x !== null
  return {
    ...p, transportes: p.transportes.map(una).filter(queda), bases: p.bases.map(una).filter(queda),
    dias: p.dias.map(d => {
      let otro = false
      return { ...d, bloques: d.bloques.flatMap(b => {
        const n = una(b), distinto = n?.opciones[0] !== b.opciones[0], limpia = distinto || otro
        otro = distinto
        return n ? [limpia ? { ...n, traslado: null, modo: '' } : n] : []
      }) }
    }),
  }
}

/** Otra ruta u otras fechas cambian todos los días: hay que rehacer la propuesta, no crear el viaje. */
export const obligaARehacer = (p: Propuesta, m: Marcas) =>
  (!!m.ruta && !!p.rutas[0] && m.ruta !== p.rutas[0].id) || (!!m.fechas && !!p.fechas[0] && m.fechas !== p.fechas[0].id)

export function total(p: Propuesta, m: Marcas): number {
  let n = p.dinero.reduce((s, d) => s + d.importe, 0)
  for (const e of todas(p)) {
    const o = elegida(e, m), antes = e.opciones[0].precio
    if (!o) n -= antes ?? 0
    else if (o !== e.opciones[0] && o.precio !== null && antes !== null) n += o.precio - antes
  }
  for (const a of p.ajustes) if (m.ajustes.includes(a.id)) n += a.diferencia ?? 0
  return Math.round(n)
}

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const fechaTexto = (f: string) => `${DIAS[new Date(`${f}T00:00:00Z`).getUTCDay()]} ${Number(f.slice(8))} de ${MESES[Number(f.slice(5, 7)) - 1]}`

/** Los comentarios que no son de una cosa concreta, sino de un paso entero. */
export const NOTAS_PASO = { 'paso-claves': 'Sobre lo que has descubierto', 'paso-ruta': 'Sobre la ruta', 'paso-fechas': 'Sobre las fechas', 'paso-ideas': 'Sobre las ideas' } as const

/** Lo que ha cambiado respecto a lo recomendado, una línea por cosa. */
export function cambios(p: Propuesta, m: Marcas): string[] {
  const out: string[] = []
  const linea = (e: Eleccion, donde: string) => {
    const o = elegida(e, m), base = e.opciones[0].titulo, nota = m.notas[e.id]?.trim()
    if (!o) out.push(`${donde}: QUITA «${base}».${nota ? ` Comentario: ${nota}` : ''}`)
    else if (o !== e.opciones[0]) out.push(`${donde}: en vez de «${base}», prefiero «${o.titulo}».${nota ? ` Comentario: ${nota}` : ''}`)
    else if (nota) out.push(`${donde}, «${base}»: ${nota}`)
  }
  const ruta = p.rutas.find(r => r.id === m.ruta), f = p.fechas.find(x => x.id === m.fechas)
  if (ruta && ruta !== p.rutas[0]) out.push(`RUTA: prefiero «${ruta.nombre}» en vez de «${p.rutas[0].nombre}».`)
  if (f && f !== p.fechas[0]) out.push(`FECHAS: prefiero del ${f.desde} al ${f.hasta}, en vez de del ${p.fechas[0].desde} al ${p.fechas[0].hasta}.`)
  const paso = (k: keyof typeof NOTAS_PASO) => { const n = m.notas[k]?.trim(); if (n) out.push(`${NOTAS_PASO[k]}: ${n}`) }
  paso('paso-claves'); paso('paso-ruta'); paso('paso-fechas')
  for (const t of p.transportes) linea(t, t.titulo)
  for (const b of p.bases) linea(b, `Alojamiento en ${b.lugar}`)
  for (const d of p.dias) {
    for (const b of d.bloques) linea(b, `${fechaTexto(d.fecha)}${b.hora ? `, ${b.hora}` : ''}`)
    const nota = m.notas[d.fecha]?.trim()
    if (nota) out.push(`${fechaTexto(d.fecha)}, el día entero: ${nota}`)
  }
  for (const a of p.ajustes) if (m.ajustes.includes(a.id)) out.push(`APLICA la idea «${a.titulo}».`)
  paso('paso-ideas')
  for (const q of p.preguntas) { const r = m.preguntas[q.id]?.trim(); if (r) out.push(`A tu pregunta «${q.pregunta}»: ${r}`) }
  if (m.general.trim()) out.push(`En general: ${m.general.trim()}`)
  return out
}
