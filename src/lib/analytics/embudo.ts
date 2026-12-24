// De la portada a la solicitud: cuánta gente llega a cada pregunta y dónde lo
// deja. Puro y sin el alias `@/`, como aggregate.ts: lo importa la edge function.

import { PASOS, type Paso } from '../../../supabase/functions/_shared/tripRequest.ts'
import type { VistaCruda } from './aggregate.ts'

/**
 * Desde cuándo se mide en qué pregunta está cada visita. Las anteriores no lo
 * decían, y contarlas parecería que todas se fueron en la primera pantalla.
 * Al publicar la web para todo el mundo, ponerlo al día: así no cuentan las pruebas.
 */
export const MEDIDO_DESDE = '2026-12-24T16:15:00.000Z'

export interface Embudo {
  portada: number
  /** De las que vieron la portada, cuántas abrieron el formulario. */
  portadaYFormulario: number
  formulario: number
  /** Sesiones que llegaron a cada pregunta o la pasaron. Nunca crece. */
  pasos: { paso: Paso; llegan: number }[]
  enviadas: number
  origenes: { clave: string; sesiones: number; formulario: number; enviadas: number }[]
  /** Sesiones con la cuenta iniciada: vosotros y quien ya usa la app. No cuentan. */
  conCuenta: number
}

const FORM = '/solicitar'
const MAX_ORIGENES = 8

export function resumirEmbudo(filas: VistaCruda[], desde = MEDIDO_DESDE): Embudo {
  // -2: no abrió el formulario; -1: lo abrió sin empezar; PASOS.length: lo envió.
  const sesiones = new Map<string, { portada: boolean; hasta: number; cuenta: boolean; origen: string }>()
  for (const v of filas) {
    if (Date.parse(v.at) < Date.parse(desde)) continue
    let s = sesiones.get(v.sessionId)
    if (!s) sesiones.set(v.sessionId, s = { portada: false, hasta: -2, cuenta: false, origen: v.utmSource?.toLowerCase() ?? v.referrerHost ?? 'directo' })
    if (v.userId) s.cuenta = true
    if (v.path === '/') s.portada = true
    else if (v.path === FORM) s.hasta = Math.max(s.hasta, -1)
    else if (v.path === `${FORM}/enviada`) s.hasta = PASOS.length
    else if (v.path.startsWith(`${FORM}/`)) {
      const i = PASOS.indexOf(v.path.slice(FORM.length + 1) as Paso)
      if (i >= 0) s.hasta = Math.max(s.hasta, i)
    }
  }

  const todas = [...sesiones.values()].filter(s => s.portada || s.hasta > -2)
  const buenas = todas.filter(s => !s.cuenta)
  const llegan = (n: number, de = buenas) => de.filter(s => s.hasta >= n).length

  const porOrigen = new Map<string, typeof buenas>()
  for (const s of buenas) porOrigen.set(s.origen, [...(porOrigen.get(s.origen) ?? []), s])

  return {
    portada: buenas.filter(s => s.portada).length,
    portadaYFormulario: buenas.filter(s => s.portada && s.hasta > -2).length,
    formulario: llegan(-1),
    pasos: PASOS.map((paso, i) => ({ paso, llegan: llegan(i) })),
    enviadas: llegan(PASOS.length),
    origenes: [...porOrigen]
      .map(([clave, ss]) => ({ clave, sesiones: ss.length, formulario: llegan(-1, ss), enviadas: llegan(PASOS.length, ss) }))
      .sort((a, b) => b.enviadas - a.enviadas || b.sesiones - a.sesiones)
      .slice(0, MAX_ORIGENES),
    conCuenta: todas.length - buenas.length,
  }
}
