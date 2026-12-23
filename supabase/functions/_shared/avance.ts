// Lo que va haciendo Claude con una solicitud: las fases y en cuál está. Módulo
// PURO, compartido por el conector (que lo apunta) y el panel (que lo enseña).

export const FASES = {
  propuesta: [
    { id: 'entender', titulo: 'Entender al grupo' }, { id: 'investigar', titulo: 'Investigar el destino' }, { id: 'ruta', titulo: 'Decidir la ruta' },
    { id: 'precios', titulo: 'Comparar fechas y precios' }, { id: 'dias', titulo: 'Organizar los días' }, { id: 'revisar', titulo: 'Repasarlo todo' },
  ],
  viaje: [
    { id: 'crear', titulo: 'Crear el viaje' }, { id: 'plan', titulo: 'Pasar los días al plan' }, { id: 'comer', titulo: 'Sitios para comer e ideas' },
    { id: 'trayectos', titulo: 'Trayectos y guía práctica' }, { id: 'reservas', titulo: 'Reservas con sus enlaces' }, { id: 'audioguias', titulo: 'Escribir las audioguías' }, { id: 'repaso', titulo: 'Último repaso' },
  ],
} as const
export type Tarea = keyof typeof FASES
export const IDS_FASE: string[] = Object.values(FASES).flat().map(f => f.id)
/** Las apunta el conector solo, al publicar la propuesta o dejar el viaje para revisar. */
export const FIN: Record<Tarea, string> = { propuesta: 'lista', viaje: 'entregable' }
/** Sin noticias tanto tiempo, puede que se haya parado. */
export const CALLADO_MIN = 12

export interface Apunte { id: number; fase: string; texto: string; queda: string | null; enlace: string | null; place_id: string | null; created_at: string }
export interface Avance {
  tarea: Tarea
  terminado: boolean
  /** Lo de esta vuelta, lo último al final. */
  apuntes: Apunte[]
  fases: { id: string; titulo: string; estado: 'hecha' | 'ahora' | 'falta' }[]
  ultimo: Apunte
  queda: string | null
}

const tareaDe = (fase: string): Tarea | null =>
  (Object.keys(FASES) as Tarea[]).find(t => FIN[t] === fase || FASES[t].some(f => f.id === fase)) ?? null

/** La vuelta en marcha, o la última si ya acabó. Cada propuesta rehecha y el viaje son vueltas distintas. */
export function avance(todos: Apunte[]): Avance | null {
  const xs = todos.filter(x => tareaDe(x.fase)), ultimo = xs.at(-1)
  if (!ultimo) return null
  const tarea = tareaDe(ultimo.fase)!, terminado = ultimo.fase === FIN[tarea]
  let i = xs.length - 1
  while (i > 0 && tareaDe(xs[i - 1].fase) === tarea && xs[i - 1].fase !== FIN[tarea]) i--
  const apuntes = xs.slice(i), orden = FASES[tarea].map(f => f.id as string)
  const hasta = Math.max(...apuntes.map(x => orden.indexOf(x.fase)))
  return {
    tarea, terminado, apuntes, ultimo,
    // Puede volver atrás a corregir: «ahora» es lo último que ha dicho.
    fases: FASES[tarea].map((f, k) => ({ ...f, estado: terminado ? 'hecha' : f.id === ultimo.fase ? 'ahora' : k <= hasta ? 'hecha' : 'falta' })),
    queda: terminado ? null : apuntes.findLast(x => x.queda)?.queda ?? null,
  }
}
