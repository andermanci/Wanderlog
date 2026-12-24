// La solicitud de viaje: qué se pregunta, cómo se llama cada opción y qué es
// válido. Módulo PURO, porque lo comparten la web (Vite) y
// las Edge Functions (Deno): una sola lista de preguntas para todos.

import { leerTarifa, precioViaje, TARIFA } from './tarifa.ts'

export interface Opcion { id: string; label: string; nota?: string }

export const RESERVADO: Opcion[] = [
  { id: 'nada', label: 'Nada todavía' },
  { id: 'vuelos', label: 'Los vuelos' },
  { id: 'alojamiento', label: 'El alojamiento' },
  { id: 'entradas', label: 'Alguna entrada' },
]
export const RELACION: Opcion[] = [
  { id: 'pareja', label: 'Pareja' },
  { id: 'familia', label: 'Familia' },
  { id: 'amigos', label: 'Amigos' },
  { id: 'solo', label: 'Voy por mi cuenta' },
]
export const OCASION: Opcion[] = [
  { id: 'vacaciones', label: 'Vacaciones' },
  { id: 'luna_de_miel', label: 'Luna de miel' },
  { id: 'aniversario', label: 'Aniversario' },
  { id: 'cumple', label: 'Cumpleaños' },
  { id: 'escapada', label: 'Escapada' },
  { id: 'otra', label: 'Otra cosa' },
]
export const ALOJAMIENTO: Opcion[] = [
  { id: 'hotel', label: 'Hotel', nota: 'Desayuno y recepción' },
  { id: 'apartamento', label: 'Apartamento', nota: 'Cocina y a vuestro aire' },
  { id: 'rural', label: 'Casa con encanto', nota: 'Pequeño y con historia' },
  { id: 'resort', label: 'Resort', nota: 'Piscina y descanso' },
  { id: 'camping', label: 'Camping', nota: 'Cerca de la naturaleza' },
]
export const ZONA: Opcion[] = [
  { id: 'centro', label: 'En pleno centro' },
  { id: 'tranquila', label: 'Zona tranquila' },
  { id: 'transporte', label: 'Bien comunicada' },
  { id: 'da_igual', label: 'Me da igual' },
]
export const INCLUYE: Opcion[] = [
  { id: 'vuelos', label: 'Vuelos' },
  { id: 'alojamiento', label: 'Alojamiento' },
  { id: 'comidas', label: 'Comidas' },
  { id: 'actividades', label: 'Actividades' },
]
/** Cuánto se pueden mover las fechas. Decide si se comparan precios de otras semanas. */
export const FLEXIBLE: Opcion[] = [
  { id: 'no', label: 'No, tienen que ser esas' },
  { id: 'dias', label: 'Unos días' },
  { id: 'semanas', label: 'Unas semanas' },
  { id: 'cuando_sea', label: 'Cuando salga mejor' },
]
export const VUELOS: Opcion[] = [
  { id: 'directo', label: 'Directo, aunque cueste más' },
  { id: 'escala', label: 'Con escala si se ahorra' },
  { id: 'otro_aeropuerto', label: 'Podemos salir de otro aeropuerto' },
]
/** En qué gastar cuando no llega para todo. */
export const PRIORIDAD: Opcion[] = [
  { id: 'dormir', label: 'Dormir mejor' },
  { id: 'comer', label: 'Comer bien' },
  { id: 'actividades', label: 'Hacer más cosas' },
  { id: 'comodidad', label: 'Ir más cómodos' },
  { id: 'ahorrar', label: 'Gastar lo menos posible' },
]
export const FAMOSOS: Opcion[] = [
  { id: 'famosos', label: 'Los famosos, aunque haya gente' },
  { id: 'mezcla', label: 'Un poco de todo' },
  { id: 'tranquilos', label: 'Parecidos, pero con menos gente' },
]
export const CAMBIOS: Opcion[] = [
  { id: 'pocos', label: 'Los menos posibles' },
  { id: 'necesarios', label: 'Los que hagan falta' },
]
export const RITMO: Opcion[] = [
  { id: 'tranquilo', label: 'Sin prisa', nota: 'Una o dos cosas al día y tiempo para perderse' },
  { id: 'equilibrado', label: 'Equilibrado', nota: 'Lo importante, con ratos libres' },
  { id: 'intenso', label: 'A tope', nota: 'Verlo todo, ya descansaréis en casa' },
]
export const MADRUGAR: Opcion[] = [
  { id: 'si', label: 'Sin problema' },
  { id: 'a_veces', label: 'Algún día' },
  { id: 'no', label: 'Mejor no' },
]
export const ANDAR: Opcion[] = [
  { id: 'poco', label: 'Poco' },
  { id: 'normal', label: 'Lo normal' },
  { id: 'mucho', label: 'Mucho' },
]
export const TRANSPORTE: Opcion[] = [
  { id: 'publico', label: 'Transporte público' },
  { id: 'coche', label: 'Coche de alquiler' },
  { id: 'taxi', label: 'Taxi o traslados' },
  { id: 'da_igual', label: 'Lo que convenga' },
]
export const INTERESES: Opcion[] = [
  { id: 'playa', label: 'Playa' },
  { id: 'montana', label: 'Montaña' },
  { id: 'naturaleza', label: 'Naturaleza' },
  { id: 'cultura', label: 'Arte y museos' },
  { id: 'historia', label: 'Historia' },
  { id: 'mercados', label: 'Mercados y compras' },
  { id: 'parques', label: 'Parques de atracciones' },
  { id: 'aventura', label: 'Aventura' },
  { id: 'relax', label: 'Relax y termas' },
  { id: 'animales', label: 'Animales' },
  { id: 'barco', label: 'Paseos en barco' },
  { id: 'noche', label: 'Vida nocturna' },
]
export const COMIDA: Opcion[] = [
  { id: 'local', label: 'Cocina local' },
  { id: 'callejera', label: 'Puestos callejeros' },
  { id: 'especial', label: 'Una cena especial' },
  { id: 'sencilla', label: 'Rápido y sencillo' },
  { id: 'cafes', label: 'Cafés y dulces' },
  { id: 'conocida', label: 'Sabores conocidos' },
]

export interface Respuestas {
  destinoModo: 'sitio' | 'sorpresa' | null
  destino: string
  otrosDestinos: string
  salida: string
  reservado: string[]
  reservadoDetalle: string
  fechasModo: 'exactas' | 'flexibles'
  desde: string          // YYYY-MM-DD
  hasta: string
  mes: string            // YYYY-MM
  noches: number
  flexible: string
  vuelos: string[]
  adultos: number
  menores: number[]      // edades; -1 = todavía sin elegir
  relacion: string
  ocasion: string
  porLibre: boolean
  alojamiento: string[]
  zona: string
  presupuestoTipo: 'total' | 'persona' | 'orientad'
  presupuesto: number
  incluye: string[]
  prioridad: string[]
  famosos: string
  cambios: string
  ritmo: string
  madrugar: string
  andar: string
  transporte: string[]
  intereses: string[]
  imprescindibles: string
  evitar: string
  conocidos: string
  recuerdo: string
  comida: string[]
  dieta: string
  movilidad: string
  consienteSalud: boolean
  nombre: string
  correo: string
  telefono: string
  comentarios: string
  privacidad: boolean
}

export const VACIA: Respuestas = {
  destinoModo: null, destino: '', otrosDestinos: '', salida: '', reservado: [], reservadoDetalle: '',
  fechasModo: 'flexibles', desde: '', hasta: '', mes: '', noches: 7, flexible: '', vuelos: [],
  adultos: 2, menores: [], relacion: '', ocasion: '', porLibre: false,
  alojamiento: [], zona: '', presupuestoTipo: 'total', presupuesto: 2500, incluye: ['vuelos', 'alojamiento'], prioridad: [], cambios: '', famosos: '',
  ritmo: '', madrugar: '', andar: '', transporte: [],
  intereses: [], imprescindibles: '', evitar: '', conocidos: '', recuerdo: '',
  comida: [], dieta: '', movilidad: '', consienteSalud: false,
  nombre: '', correo: '', telefono: '', comentarios: '', privacidad: false,
}

export const PASOS = ['destino', 'salida', 'fechas', 'grupo', 'alojamiento', 'presupuesto', 'ritmo', 'gustos', 'comida', 'contacto'] as const
export type Paso = typeof PASOS[number]

export const MAX_ADULTOS = 20
export const MAX_MENORES = 10
export const MAX_NOCHES = 60
export const MAX_TEXTO = 1500

export const esFecha = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s
export const esCorreo = (s: string) => s.length <= 200 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(s)

export const nochesEntre = (desde: string, hasta: string) =>
  Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000)

/** Qué le falta a un paso para poder seguir, dicho para quien lo rellena. `null` = nada. */
export function falta(paso: Paso, r: Respuestas, hoy: string): string | null {
  switch (paso) {
    case 'destino':
      if (r.destinoModo === 'sorpresa') return null
      return r.destinoModo === 'sitio' && r.destino.trim() ? null : 'Elige un destino, o deja que te lo propongamos.'
    case 'fechas':
      if (r.fechasModo === 'flexibles') {
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(r.mes)) return 'Elige un mes aproximado.'
        if (r.mes < hoy.slice(0, 7)) return 'Ese mes ya ha pasado.'
        return r.noches >= 1 && r.noches <= MAX_NOCHES ? null : `Las noches van de 1 a ${MAX_NOCHES}.`
      }
      if (!esFecha(r.desde) || !esFecha(r.hasta)) return 'Pon la fecha de ida y la de vuelta.'
      if (r.desde < hoy) return 'La fecha de ida ya ha pasado.'
      if (r.hasta <= r.desde) return 'La vuelta tiene que ser después de la ida.'
      return nochesEntre(r.desde, r.hasta) <= MAX_NOCHES ? null : `Como mucho, ${MAX_NOCHES} noches.`
    case 'grupo':
      if (r.adultos < 1) return 'Tiene que viajar al menos una persona adulta.'
      if (r.adultos > MAX_ADULTOS || r.menores.length > MAX_MENORES) return 'Para grupos tan grandes, escríbenos directamente.'
      return r.menores.every(e => Number.isInteger(e) && e >= 0 && e <= 17) ? null : 'Dinos la edad de cada menor.'
    case 'presupuesto':
      return r.presupuestoTipo === 'orientad' || (r.presupuesto >= 100 && r.presupuesto <= 100000) ? null : 'Pon un presupuesto aproximado.'
    case 'ritmo':
      return RITMO.some(o => o.id === r.ritmo) ? null : 'Elige el ritmo que más os pega.'
    case 'comida':
      return (r.dieta.trim() || r.movilidad.trim()) && !r.consienteSalud
        ? 'Para poder guardar las alergias o la movilidad necesitamos tu permiso.' : null
    case 'contacto':
      if (!r.nombre.trim()) return 'Dinos cómo te llamas.'
      if (!esCorreo(r.correo.trim())) return 'Revisa el correo: es a donde te contestaremos.'
      return r.privacidad ? null : 'Falta aceptar la política de privacidad.'
    default:
      return null
  }
}

/** Primer paso al que le falta algo; `null` si se puede enviar. */
export function primerPendiente(r: Respuestas, hoy: string): { paso: Paso; motivo: string } | null {
  for (const paso of PASOS) {
    const motivo = falta(paso, r, hoy)
    if (motivo) return { paso, motivo }
  }
  return null
}

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const nombreMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1] ?? ''} ${mes.slice(0, 4)}`.trim()

export function resumenGrupo(r: Pick<Respuestas, 'adultos' | 'menores'>): string {
  const a = `${r.adultos} adulto${r.adultos === 1 ? '' : 's'}`
  return r.menores.length ? `${a} y ${r.menores.length} menor${r.menores.length === 1 ? '' : 'es'}` : a
}

// ------------------------------------------------------------
// Lo que llega de fuera
// ------------------------------------------------------------

const LARGOS: Partial<Record<keyof Respuestas, number>> = {
  destino: 120, salida: 120, otrosDestinos: 300, dieta: 500, movilidad: 500, nombre: 120, correo: 200, telefono: 40,
}
const LISTAS: Partial<Record<keyof Respuestas, Opcion[]>> = {
  reservado: RESERVADO, relacion: RELACION, ocasion: OCASION, alojamiento: ALOJAMIENTO, zona: ZONA, incluye: INCLUYE,
  flexible: FLEXIBLE, vuelos: VUELOS, prioridad: PRIORIDAD, cambios: CAMBIOS, famosos: FAMOSOS,
  ritmo: RITMO, madrugar: MADRUGAR, andar: ANDAR, transporte: TRANSPORTE, intereses: INTERESES, comida: COMIDA,
}
const UNA_LINEA: (keyof Respuestas)[] = ['destino', 'salida', 'otrosDestinos', 'nombre', 'correo', 'telefono']

/**
 * Rehace la solicitud campo a campo desde algo en lo que no se puede confiar:
 * solo quedan los campos conocidos, con su tipo, su tamaño y opciones que
 * existen. No dice si está completa; eso lo dice `primerPendiente`.
 */
export function limpiarRespuestas(x: unknown): Respuestas {
  const crudo = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
  const r: Record<string, unknown> = {}
  for (const [k, base] of Object.entries(VACIA) as [keyof Respuestas, unknown][]) {
    const v = crudo[k]
    const lista = LISTAS[k]
    if (k === 'menores') {
      r[k] = Array.isArray(v) ? v.slice(0, MAX_MENORES + 1).map(e => Number.isInteger(e) ? e : -1) : []
    } else if (Array.isArray(base)) {
      r[k] = Array.isArray(v) ? (lista ?? []).filter(o => v.includes(o.id)).map(o => o.id) : []
    } else if (lista) {
      r[k] = lista.some(o => o.id === v) ? v : ''
    } else if (typeof base === 'boolean') {
      r[k] = v === true
    } else if (typeof base === 'number') {
      r[k] = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0
    } else if (typeof base === 'string') {
      // Fuera los caracteres de control; los saltos de línea, solo donde caben.
      // eslint-disable-next-line no-control-regex
      const t = typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ') : ''
      r[k] = (UNA_LINEA.includes(k) ? t.replace(/\s+/g, ' ') : t).trim().slice(0, LARGOS[k] ?? MAX_TEXTO)
    }
  }
  r.destinoModo = crudo.destinoModo === 'sitio' || crudo.destinoModo === 'sorpresa' ? crudo.destinoModo : null
  r.fechasModo = crudo.fechasModo === 'exactas' ? 'exactas' : 'flexibles'
  r.presupuestoTipo = crudo.presupuestoTipo === 'persona' || crudo.presupuestoTipo === 'orientad' ? crudo.presupuestoTipo : 'total'
  // Lo que se quedó escrito en la opción que al final no se eligió.
  if (r.destinoModo === 'sorpresa') r.destino = ''
  if (r.fechasModo === 'exactas') { r.mes = ''; r.noches = 0 } else { r.desde = ''; r.hasta = '' }
  if (r.presupuestoTipo === 'orientad') { r.presupuesto = 0; r.incluye = [] }
  return r as unknown as Respuestas
}

/** Las respuestas sin los datos de contacto, que se guardan en columnas aparte. */
export type Contestado = Omit<Respuestas, 'nombre' | 'correo' | 'telefono' | 'privacidad'>
export function sinContacto(r: Respuestas): Contestado {
  const resto: Partial<Respuestas> = { ...r }
  delete resto.nombre
  delete resto.correo
  delete resto.telefono
  delete resto.privacidad
  return resto as Contestado
}

// ------------------------------------------------------------
// Cómo se cuenta: panel, correo y Claude
// ------------------------------------------------------------

// Las solicitudes guardadas antes de añadir una pregunta no traen ese campo.
const etiqueta = (lista: Opcion[], id: string | undefined) => lista.find(o => o.id === id)?.label ?? ''
export const etiquetas = (lista: Opcion[], ids: string[] | undefined) => (ids ?? []).map(id => etiqueta(lista, id)).filter(Boolean).join(', ')
const fechaLarga = (f: string) => `${Number(f.slice(8, 10))} de ${MESES[Number(f.slice(5, 7)) - 1]} de ${f.slice(0, 4)}`
const nochesTexto = (n: number) => `${n} noche${n === 1 ? '' : 's'}`

export const textoDestino = (r: Contestado) => r.destinoModo === 'sorpresa' ? 'Destino por decidir' : r.destino
export const textoFechas = (r: Contestado) => r.fechasModo === 'exactas'
  ? `Del ${fechaLarga(r.desde)} al ${fechaLarga(r.hasta)} (${nochesTexto(nochesEntre(r.desde, r.hasta))})`
  : `Fechas flexibles: ${nombreMes(r.mes)}, ${nochesTexto(r.noches)}`
export function textoGrupo(r: Contestado): string {
  const edades = r.menores.length ? ` (${r.menores.map(e => e === 0 ? 'menos de 1 año' : `${e} año${e === 1 ? '' : 's'}`).join(', ')})` : ''
  return resumenGrupo(r) + edades
}
export function textoPresupuesto(r: Contestado): string {
  if (r.presupuestoTipo === 'orientad') return 'Sin decidir: pide orientación'
  return `${miles(r.presupuesto)} € ${r.presupuestoTipo === 'persona' ? 'por persona' : 'en total'}`
}

export const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '.')

/** Lo que se le cobra a esta solicitud: el precio acordado, si lo hay, y la tarifa del día en que llegó. */
export interface Trato { precio?: number | null; tarifa?: unknown }

/** Días, personas y cuentas: lo que se cobra (el precio acordado o, si no hay, la tarifa) y lo que queda para el viaje. */
export function cuentas(r: Contestado, trato: Trato = {}): { dias: number; personas: number; tarifa: number; precio: number; total: number | null; paraViaje: number | null } {
  const dias = (r.fechasModo === 'exactas' ? nochesEntre(r.desde, r.hasta) : r.noches) + 1
  const personas = r.adultos + r.menores.length
  const tarifa = precioViaje(dias, personas, leerTarifa(trato.tarifa) ?? TARIFA), precio = trato.precio ?? tarifa
  const total = r.presupuestoTipo === 'orientad' ? null : r.presupuestoTipo === 'persona' ? r.presupuesto * personas : r.presupuesto
  return { dias, personas, tarifa, precio, total, paraViaje: total === null ? null : Math.max(0, total - precio) }
}

export interface Bloque { titulo: string; filas: [string, string][] }

/** Todas las respuestas con sus nombres. Lo que no se contestó no sale. */
export function bloques(r: Contestado): Bloque[] {
  const todo: Bloque[] = [
    { titulo: 'El viaje', filas: [
      ['Destino', textoDestino(r)], ['También les gustaría', r.otrosDestinos], ['Salen de', r.salida],
      ['Fechas', textoFechas(r)], ['¿Pueden moverse?', etiqueta(FLEXIBLE, r.flexible)], ['Para volar', etiquetas(VUELOS, r.vuelos)], ['Ya reservado', etiquetas(RESERVADO, r.reservado)], ['Detalle de lo reservado', r.reservadoDetalle],
    ] },
    { titulo: 'Quiénes van', filas: [
      ['Grupo', textoGrupo(r)], ['Relación', etiqueta(RELACION, r.relacion)], ['Motivo', etiqueta(OCASION, r.ocasion)],
      ['Ir por libre', r.porLibre ? 'Alguien querrá separarse algún rato' : ''],
    ] },
    { titulo: 'Presupuesto y alojamiento', filas: [
      ['Presupuesto', textoPresupuesto(r)], ['Incluye', etiquetas(INCLUYE, r.incluye)],
      ['Alojamiento', etiquetas(ALOJAMIENTO, r.alojamiento)], ['Zona', etiqueta(ZONA, r.zona)],
      ['Si hay que elegir, gastar en', etiquetas(PRIORIDAD, r.prioridad)], ['Cambios de alojamiento', etiqueta(CAMBIOS, r.cambios)],
    ] },
    { titulo: 'Ritmo', filas: [
      ['Ritmo', etiqueta(RITMO, r.ritmo)], ['Madrugar', etiqueta(MADRUGAR, r.madrugar)],
      ['Andar', etiqueta(ANDAR, r.andar)], ['Transporte', etiquetas(TRANSPORTE, r.transporte)],
    ] },
    { titulo: 'Gustos', filas: [
      ['Intereses', etiquetas(INTERESES, r.intereses)], ['Sitios que prefieren', etiqueta(FAMOSOS, r.famosos)], ['Imprescindible', r.imprescindibles], ['Mejor evitar', r.evitar],
      ['Ya conocen', r.conocidos], ['Un viaje que les encantó', r.recuerdo],
    ] },
    { titulo: 'Comida y necesidades', filas: [
      ['Comida', etiquetas(COMIDA, r.comida)], ['Alergias o dietas', r.dieta], ['Accesibilidad', r.movilidad],
    ] },
    { titulo: 'Comentarios', filas: [['Comentarios', r.comentarios]] },
  ]
  return todo
    .map(b => ({ ...b, filas: b.filas.filter(([, v]) => v) }))
    .filter(b => b.filas.length)
}
