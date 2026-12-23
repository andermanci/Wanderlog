import { formatDate } from '@/lib/utils'

export const euros = (n: number) => `${Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' })} €`
export const diferencia = (n: number) => `${n > 0 ? '+' : '−'}${euros(Math.abs(n))}`
/** «4 – 12 may 2027» o «28 may – 5 jun 2027». */
export const tramo = (a: string, b: string) => `${formatDate(a, a.slice(0, 7) === b.slice(0, 7) ? 'd' : a.slice(0, 4) === b.slice(0, 4) ? 'd MMM' : 'd MMM yyyy')} – ${formatDate(b, 'd MMM yyyy')}`
/** Los precios son, como muy tarde, del día en que se guardó la propuesta. */
export function precios(guardada: string): { texto: string; viejos: boolean } {
  const dias = Math.floor((Date.now() - Date.parse(guardada)) / 86400000)
  return { texto: `Precios del ${formatDate(guardada, "d 'de' MMMM")} como muy tarde${dias > 0 ? `, hace ${dias} ${dias === 1 ? 'día' : 'días'}` : ''}.`, viejos: dias > 3 }
}
export const duracion = (min: number) => min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ''}`
