import type { AdminRequestRow, FaseTiempo } from '@/types/database'
import { cobro } from './solicitudes'

export const FASES: Record<FaseTiempo, string> = { preparar: 'Preparar', revisar: 'Revisar', cliente: 'Hablar con el cliente', cambios: 'Cambios' }

/** Los minutos escritos a mano: entero, hasta un día entero, o null. */
export const minutosValidos = (x: string) => /^\d{1,4}$/.test(x) && Number(x) >= 1 && Number(x) <= 1440 ? Number(x) : null

/** Euros por hora, sin decimales. null si falta el precio o el tiempo. */
export const euroHora = (precio: number, minutos: number) => precio > 0 && minutos > 0 ? Math.round(precio / (minutos / 60)) : null

/**
 * A cuánto ha salido la hora en los viajes ya entregados que tienen precio y tiempo apuntado.
 * Los que siguen en marcha no cuentan: les falta trabajo y saldrían mejor de lo que son.
 */
export function mediaHora(filas: AdminRequestRow[], totales: Map<string, number>) {
  let euros = 0, minutos = 0, viajes = 0
  for (const s of filas) {
    const m = totales.get(s.id) ?? 0, { precio } = cobro(s)
    if (s.status !== 'entregada' || !precio || !m) continue
    euros += precio
    minutos += m
    viajes++
  }
  const hora = euroHora(euros, minutos)
  return hora === null ? null : { hora, viajes }
}
