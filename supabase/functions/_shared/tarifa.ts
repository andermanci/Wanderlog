// Lo que cobramos por preparar un viaje. Los números se cambian en el panel
// (/admin/precios, tabla pricing) y cada solicitud guarda los del día en que
// llegó. El precio es por prepararlo; el viaje lo paga el cliente aparte.
export interface Tarifa {
  /** € por día de viaje. */
  porDia: number
  /** € aunque sea una escapada corta. */
  minimo: number
  /** Incluidas en el precio por día. */
  personas: number
  /** € al día por cada una de más. */
  personaExtra: number
}
/** La primera. Solo para solicitudes leídas sin tarifa. */
export const TARIFA: Tarifa = { porDia: 35, minimo: 150, personas: 4, personaExtra: 5 }

/** Los topes que pone la base de datos (075). */
export const TOPES: Record<keyof Tarifa, [number, number]> = { porDia: [1, 1000], minimo: [0, 10000], personas: [1, 20], personaExtra: [0, 1000] }

export function leerTarifa(x: unknown): Tarifa | null {
  const t = x as Tarifa | null
  return t && typeof t === 'object' && (Object.keys(TOPES) as (keyof Tarifa)[]).every(k => Number.isInteger(t[k]) && t[k] >= TOPES[k][0] && t[k] <= TOPES[k][1]) ? t : null
}

/** Rondas de cambios sobre la propuesta que entran en el precio. */
export const RONDAS = 2

export function precioViaje(dias: number, personas: number, t: Tarifa = TARIFA): number {
  const extra = Math.max(0, personas - t.personas) * t.personaExtra
  return Math.max(t.minimo, dias * (t.porDia + extra))
}
