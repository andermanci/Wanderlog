import type { Llamada } from '@/types/database'

/** Cuánto se sigue mostrando una llamada después de su hora: puede empezar tarde o alargarse. */
const MARGEN_MS = 2 * 60 * 60_000
const DURACION_MS = 30 * 60_000

/** El enlace de Meet limpio, se pegue como se pegue, o null si no lo es. */
export function enlaceMeet(x: string): string | null {
  const m = /^\s*(?:https?:\/\/)?meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})(?:[/?#]\S*)?\s*$/i.exec(x)
  return m ? `https://meet.google.com/${m[1].toLowerCase()}` : null
}

export const vigente = (l: Llamada, ahora: Date) => Date.parse(l.cuando) + MARGEN_MS > ahora.getTime()

/** Las que vienen, la más cercana primero. */
export const proximas = (xs: Llamada[], ahora: Date) => xs.filter(l => vigente(l, ahora)).sort((a, b) => Date.parse(a.cuando) - Date.parse(b.cuando))

/** Para el cliente, siempre en hora peninsular: quien administra puede estar de viaje. */
export function cuandoEs(iso: string) {
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', ...o }).format(new Date(iso))
  return `${f({ weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')} a las ${f({ hour: '2-digit', minute: '2-digit' })}`
}

/** Abre Google Calendar con la cita escrita, sin el nombre del cliente. */
export function enCalendario(l: Pick<Llamada, 'cuando' | 'enlace'>, destino: string) {
  const z = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, ''), t = Date.parse(l.cuando)
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: `Videollamada: ${destino}`, dates: `${z(t)}/${z(t + DURACION_MS)}`, details: l.enlace, location: l.enlace })}`
}
