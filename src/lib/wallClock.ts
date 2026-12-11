// La hora de una reserva es «hora de reloj»: la que pone el billete, en el sitio
// donde ocurre. No es un instante que haya que traducir al huso del móvil: un
// vuelo a las 09:30 es a las 09:30 lo mires desde Bilbao o desde Tokio (igual
// que las actividades del plan, que guardan solo «09:30»).
//
// La columna es timestamptz, así que la hora de reloj se guarda TAL CUAL como
// si fuera UTC («2026-12-10T09:30:00+00:00») y se lee tal cual, sin convertir.
// El fallo de «pongo 09:30 y sale 10:30» venía de leerla como instante y
// pintarla en la hora local. Todo lo que toque documents.datetime_* pasa por aquí.
import { format, isValid, parseISO } from 'date-fns'

/** Fecha y hora tecleadas → valor que se guarda. Sin fecha no hay valor. */
export function wallToStored(date?: string | null, time?: string | null): string | null {
  if (!date) return null
  return `${date}T${(time || '00:00').slice(0, 5)}:00+00:00`
}

// «YYYY-MM-DDTHH:MM» de reloj de un valor guardado. Postgres lo devuelve en UTC;
// si alguna vez llegase con otro desfase, se normaliza antes de cortar.
function wall(stored: string): string {
  if (stored.length <= 10) return `${stored}T00:00`
  const utc = /(Z|[+-]00(:?00)?)$/.test(stored) || !/[+-]\d\d(:?\d\d)?$/.test(stored)
  if (utc) return stored.slice(0, 16)
  const d = new Date(stored)
  return isValid(d) ? d.toISOString().slice(0, 16) : stored.slice(0, 16)
}

/** Día (YYYY-MM-DD) de reloj de un valor guardado. */
export const wallDate = (stored: string | null | undefined): string | null => (stored ? wall(stored).slice(0, 10) : null)

/** Hora (HH:MM) de reloj de un valor guardado. */
export const wallTime = (stored: string | null | undefined): string | null => (stored ? wall(stored).slice(11, 16) : null)

/**
 * Un Date cuyos campos LOCALES son la hora de reloj guardada: sirve para
 * formatear («mar 17 nov · 09:30») y para comparar con «ahora». Null si no vale.
 */
export function wallAsLocal(stored: string | null | undefined): Date | null {
  if (!stored) return null
  const d = parseISO(wall(stored))
  return isValid(d) ? d : null
}

/**
 * Un instante real (el de un .ics, que sí lleva huso) → valor de reloj que se
 * guarda. Se toma la hora que marca este dispositivo, que es la que el usuario
 * ve en la vista previa antes de importar.
 */
export function instantToStored(iso: string): string | null {
  const d = new Date(iso)
  return isValid(d) ? `${format(d, "yyyy-MM-dd'T'HH:mm")}:00+00:00` : null
}
