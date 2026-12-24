import { addDays, differenceInCalendarDays, endOfMonth, format, parseISO, startOfWeek } from 'date-fns'
import type { AdminRequestRow, RequestSignals } from '@/types/database'

const dia = (d: Date) => format(d, 'yyyy-MM-dd')
const FECHA = /^\d{4}-\d{2}-\d{2}/

export interface Viaje {
  s: AdminRequestRow
  /** Primer y último día, YYYY-MM-DD. */
  desde: string
  hasta: string
  /** Sin confirmar: el cliente aún no ha dicho que sí. */
  estado: 'sin_confirmar' | 'en_marcha' | 'entregado'
}

/** Los que tienen fechas, por orden de salida, y los que solo tienen mes. Mandan las del viaje ya creado. */
export function repartir(filas: AdminRequestRow[], senales: Map<string, RequestSignals> | undefined) {
  const viajes: Viaje[] = [], sinDia: AdminRequestRow[] = []
  for (const s of filas) {
    if (s.status === 'descartada') continue
    const x = senales?.get(s.id), r = s.answers, exactas = r.fechasModo === 'exactas'
    const desde = x?.inicio ?? (exactas ? r.desde : ''), hasta = x?.fin ?? (exactas ? r.hasta : '')
    if (FECHA.test(desde) && FECHA.test(hasta) && desde <= hasta) {
      const estado = s.status === 'entregada' ? 'entregado' : s.acepto_at || s.trip_id || s.status === 'en_revision' ? 'en_marcha' : 'sin_confirmar'
      viajes.push({ s, desde: desde.slice(0, 10), hasta: hasta.slice(0, 10), estado })
    } else if (!exactas) sinDia.push(s)
  }
  return { viajes: viajes.sort((a, b) => a.desde.localeCompare(b.desde) || a.hasta.localeCompare(b.hasta)), sinDia }
}

export const tocan = (viajes: Viaje[], desde: string, hasta: string) => viajes.filter(v => v.desde <= hasta && v.hasta >= desde)
export const finDeMes = (mes: string) => dia(endOfMonth(parseISO(`${mes}-01`)))

export interface Barra { v: Viaje; col: number; ancho: number; carril: number; empieza: boolean; acaba: boolean }

/** Las semanas del mes, de lunes a domingo, con las barras de cada una. */
export function semanas(mes: string, viajes: Viaje[]): { dias: string[]; barras: Barra[]; carriles: number }[] {
  const salida = [], fin = finDeMes(mes)
  for (let l = startOfWeek(parseISO(`${mes}-01`), { weekStartsOn: 1 }); dia(l) <= fin; l = addDays(l, 7)) {
    const dias = Array.from({ length: 7 }, (_, i) => dia(addDays(l, i)))
    const libres: number[] = [] // por carril, la primera columna libre
    const barras = tocan(viajes, dias[0], dias[6]).map((v): Barra => {
      const col = Math.max(0, dias.indexOf(v.desde)), ultimo = v.hasta > dias[6] ? 6 : dias.indexOf(v.hasta)
      let carril = libres.findIndex(c => c <= col)
      if (carril < 0) carril = libres.length
      libres[carril] = ultimo + 1
      return { v, col, ancho: ultimo - col + 1, carril, empieza: v.desde >= dias[0], acaba: v.hasta <= dias[6] }
    })
    salida.push({ dias, barras, carriles: libres.length })
  }
  return salida
}

/** Los primeros días del mes en que más viajes coinciden. null = nunca hay dos a la vez. */
export function coinciden(mes: string, viajes: Viaje[]): { desde: string; hasta: string; viajes: Viaje[] } | null {
  let mejor: { desde: string; hasta: string; viajes: Viaje[] } | null = null
  const fin = finDeMes(mes)
  for (let d = `${mes}-01`; d <= fin; d = dia(addDays(parseISO(d), 1))) {
    const hoy = tocan(viajes, d, d)
    if (hoy.length < 2) continue
    if (!mejor || hoy.length > mejor.viajes.length) mejor = { desde: d, hasta: d, viajes: hoy }
    else if (dia(addDays(parseISO(mejor.hasta), 1)) === d && hoy.every((v, i) => v === mejor!.viajes[i]) && hoy.length === mejor.viajes.length) mejor.hasta = d
  }
  return mejor
}

/** Cómo está hoy: antes de salir, de viaje o de vuelta. */
export function cuando({ desde, hasta }: Pick<Viaje, 'desde' | 'hasta'>, hoy: string): string {
  const n = differenceInCalendarDays(parseISO(desde), parseISO(hoy))
  if (hasta < hoy) return 'Ya han vuelto'
  if (n > 0) return n === 1 ? 'Sale mañana' : `Sale en ${n} días`
  return hasta === hoy ? 'Vuelve hoy' : n === 0 ? 'Sale hoy' : 'De viaje ahora'
}
