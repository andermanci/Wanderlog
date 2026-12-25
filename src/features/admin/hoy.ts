import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import { formatDate } from '@/lib/utils'
import type { AdminRequestRow, RequestSignals } from '@/types/database'
import { euros } from './propuesta/formato'
import { cobro, ESTADOS, esperaHasta, FALTA, finDe, reciente } from './solicitudes'

export interface Tarea {
  texto: string
  /** Lo que aprieta: sale pronto y no está entregado. */
  prisa?: string
  /** true: te toca a ti. false: se espera al cliente, a Claude o a una fecha. */
  mia: boolean
  /** Menor = antes. */
  orden: number
  /** A dónde lleva. */
  a: string
  /** Se espera a que pasen los 14 días para desistir. */
  catorce?: boolean
}

/** Con cuántos días de margen se avisa de que un viaje sin entregar sale pronto. */
export const DIAS_PRISA = 14
/** Si Claude lleva este rato sin contar ni guardar nada, se da por parado. */
const PARADO_MS = 60 * 60_000

/** Qué falta en una solicitud: una sola cosa, la primera. null = nada. */
export function tarea(s: AdminRequestRow, x: RequestSignals | undefined, ahora: Date): Tarea | null {
  const hoy = format(ahora, 'yyyy-MM-dd'), ficha = `/admin/solicitudes/${s.id}`, propuesta = `${ficha}/propuesta`
  const mia = (texto: string, orden: number, a = ficha): Tarea => ({ texto, orden, a, mia: true })
  const espera = (texto: string): Tarea => ({ texto, orden: 50, a: ficha, mia: false })
  if (s.status === 'descartada') return null

  const { falta, mitades } = cobro(s)
  if (s.status === 'entregada') {
    if (falta === 'pago2') return mia(`${FALTA.pago2}: ${euros(mitades[1])}`, 30)
    if (falta) return mia(FALTA[falta], 30)
    return reciente(x?.fin ?? finDe(s, undefined), hoy) ? mia('Ya han vuelto: pide su opinión', 40) : null
  }

  const quieto = (t: string | null | undefined) => !t || ahora.getTime() - Date.parse(t) > PARADO_MS
  const siguiente = (): Tarea => {
    if (s.status === 'nueva') return mia(ESTADOS.nueva.toca, 11)
    if (s.trip_id) return mia(falta === 'pago2' ? 'Revisa el viaje y cobra la segunda mitad' : ESTADOS.en_revision.toca, 20)
    if (x?.contesto_at && !x.accion) return mia('Ha contestado a la propuesta', 10, `${propuesta}?paso=aviso`)
    if (x?.lista_at) {
      if (x.accion === 'crear') return mia('Pídele a Claude que cree el viaje', 20)
      if (x.accion === 'rehacer') return mia('Pídele a Claude que revise tus cambios', 20)
      return x.compartida ? espera('El cliente tiene la propuesta') : mia('Elige en la propuesta', 12, propuesta)
    }
    if (x?.propuesta_at || x?.avance_at) return quieto(x.propuesta_at) && quieto(x.avance_at) ? mia('Claude se ha quedado a medias', 15) : espera('Claude está preparando la propuesta')
    if (falta === 'pago1') return espera(`${FALTA.pago1}: ${euros(mitades[0])}`)
    if (falta) return espera(FALTA[falta])
    const dia = esperaHasta(s, hoy)
    return dia ? { ...espera(`Podéis empezar el ${formatDate(dia, "d 'de' MMMM")}`), catorce: true } : mia(ESTADOS.aceptada.toca, 20)
  }
  const t = siguiente(), sale = x?.inicio ?? (s.answers.fechasModo === 'exactas' ? s.answers.desde : null)
  if (!sale) return t
  const dias = differenceInCalendarDays(parseISO(sale), parseISO(hoy))
  if (Number.isNaN(dias) || dias > DIAS_PRISA) return t
  // Con el viaje encima, también lo que se espera es cosa tuya: hay que insistir.
  const prisa = dias < 0 ? 'La fecha de salida ya ha pasado' : dias === 0 ? 'Sale hoy y no está entregado' : dias === 1 ? 'Sale mañana y no está entregado' : `Sale en ${dias} días y no está entregado`
  // Con los 14 días por medio casi no queda tiempo: lo que sirve es que pida empezar ya.
  return { ...t, ...(t.catorce && { texto: 'Pregúntale si quiere que empecéis ya' }), prisa, mia: true, orden: dias < 0 ? 5 : dias / 100 }
}

/** Lo cobrado este mes, lo que falta de los que han dicho que sí y el precio medio. Sale de lo apuntado en cada ficha. */
export function dinero(filas: AdminRequestRow[], ahora: Date) {
  const mes = format(ahora, 'yyyy-MM'), este = (t: string | null) => !!t && format(parseISO(t), 'yyyy-MM') === mes
  let cobrado = 0, pendiente = 0, total = 0, viajes = 0
  for (const s of filas) {
    const { precio, mitades: [a, b] } = cobro(s)
    cobrado += (este(s.pago1_at) ? a : 0) + (este(s.pago2_at) ? b : 0)
    if (!s.acepto_at || !precio || s.status === 'descartada') continue
    pendiente += (s.pago1_at ? 0 : a) + (s.pago2_at ? 0 : b)
    total += precio
    viajes++
  }
  return { cobrado, pendiente, medio: viajes ? Math.round(total / viajes) : null, viajes }
}
