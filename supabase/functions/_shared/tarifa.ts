// Lo que cobramos por preparar un viaje. Un solo sitio para la portada, el
// panel y el encargo a Claude: cambiar el precio es cambiar estos números.
// El precio es por el trabajo de prepararlo; el viaje lo paga el cliente aparte.
export const TARIFA = {
  porDia: 35,          // € por día de viaje
  minimo: 150,         // € aunque sea una escapada corta
  personas: 4,         // incluidas
  personaExtra: 5,     // € al día por cada una de más
}

/** Rondas de cambios sobre la propuesta que entran en el precio. */
export const RONDAS = 2

export function precioViaje(dias: number, personas: number): number {
  const extra = Math.max(0, personas - TARIFA.personas) * TARIFA.personaExtra
  return Math.max(TARIFA.minimo, dias * (TARIFA.porDia + extra))
}
