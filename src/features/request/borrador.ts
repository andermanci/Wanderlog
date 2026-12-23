import { VACIA, type Respuestas } from '../../../supabase/functions/_shared/tripRequest'

// El borrador vive solo en este dispositivo hasta enviar. Las alergias y la
// movilidad son datos de salud: esas no se dejan escritas en el navegador.
const KEY = 'solicitud-borrador'

export function leerBorrador(): Respuestas {
  try {
    const crudo = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Record<string, unknown> | null
    if (!crudo || typeof crudo !== 'object') return VACIA
    // Solo entra lo que sigue existiendo y con el mismo tipo que hoy.
    const limpio = Object.entries(VACIA).map(([k, v]) => {
      const x = crudo[k]
      const vale = k === 'destinoModo' ? x === 'sitio' || x === 'sorpresa' : typeof x === typeof v && Array.isArray(x) === Array.isArray(v)
      return [k, vale ? x : v]
    })
    return Object.fromEntries(limpio) as Respuestas
  } catch {
    return VACIA
  }
}

export function guardarBorrador(r: Respuestas) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...r, dieta: '', movilidad: '', consienteSalud: false, privacidad: false }))
  } catch { /* sin almacenamiento se pierde el borrador, no el formulario */ }
}

export function borrarBorrador() {
  try { localStorage.removeItem(KEY) } catch { /* nada que borrar */ }
}
