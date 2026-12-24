import { describe, expect, it } from 'vitest'
import { PASOS } from '../../../supabase/functions/_shared/tripRequest'
import type { VistaCruda } from './aggregate'
import { MEDIDO_DESDE, resumirEmbudo } from './embudo'
import { normalizarRuta, seccionDe } from './sections'

const v = (sessionId: string, path: string, p: Partial<VistaCruda> = {}): VistaCruda => ({
  sessionId, path, section: '', referrerHost: null, utmSource: null, device: 'movil',
  country: null, region: null, ms: null, at: '2027-01-10T10:00:00.000Z', userId: null, ...p,
})

describe('resumirEmbudo', () => {
  it('cuenta sesiones por lo más lejos que llegaron, aunque vuelvan atrás o salten una pregunta', () => {
    const e = resumirEmbudo([
      v('a', '/'), v('a', '/'),
      v('b', '/'), v('b', '/solicitar'),
      v('c', '/solicitar'), v('c', '/solicitar/fechas'), v('c', '/solicitar/destino'),
      v('d', '/'), v('d', '/solicitar/contacto'), v('d', '/solicitar/enviada'),
    ])
    expect([e.portada, e.portadaYFormulario, e.formulario, e.enviadas]).toEqual([3, 2, 3, 1])
    expect(e.pasos.map(p => p.llegan)).toEqual([2, 2, 2, 1, 1, 1, 1, 1, 1, 1])
  })

  it('deja fuera a quien tiene la cuenta iniciada, lo de antes de medir y las demás pantallas', () => {
    const e = resumirEmbudo([
      v('yo', '/solicitar'), v('yo', '/solicitar/enviada', { userId: 'u' }),
      v('vieja', '/solicitar', { at: '2026-12-01T00:00:00Z' }),
      v('login', '/login'), v('cliente', '/propuesta/:id'),
      v('rara', '/solicitar/inventada'),
    ])
    expect([e.portada, e.formulario, e.enviadas, e.conCuenta]).toEqual([0, 0, 0, 1])
  })

  it('entiende la hora como la da Postgres', () => {
    const at = MEDIDO_DESDE.replace('.000Z', '.5+00:00')
    expect(resumirEmbudo([v('a', '/', { at })]).portada).toBe(1)
  })

  it('agrupa por origen: la etiqueta del enlace manda sobre la web de la que viene', () => {
    const e = resumirEmbudo([
      v('a', '/', { utmSource: 'Instagram', referrerHost: 'l.instagram.com' }),
      v('b', '/', { utmSource: 'instagram' }), v('b', '/solicitar/enviada', { utmSource: 'instagram' }),
      v('c', '/'),
    ])
    expect(e.origenes).toEqual([
      { clave: 'instagram', sesiones: 2, formulario: 1, enviadas: 1 },
      { clave: 'directo', sesiones: 1, formulario: 0, enviadas: 0 },
    ])
  })

  it('cada pregunta pasa entera por el filtro de rutas', () => {
    for (const p of [...PASOS, 'enviada']) {
      expect(normalizarRuta(`/solicitar/${p}`)).toBe(`/solicitar/${p}`)
      expect(seccionDe(`/solicitar/${p}`)).toBe('solicitud')
    }
  })
})
