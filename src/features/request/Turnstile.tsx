import { useEffect, useRef } from 'react'
import { DE_PRUEBA } from './enviar'

// Antispam de Cloudflare. Solo se carga en el último paso, y casi siempre es
// invisible: enseña una casilla únicamente si duda.

interface Api {
  render(el: HTMLElement, o: Record<string, unknown>): string
  remove(id: string): void
}
declare global { interface Window { turnstile?: Api } }

const URL_API = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
// En modo prueba, la clave de pruebas que publica Cloudflare (siempre aprueba).
const CLAVE = DE_PRUEBA || import.meta.env.DEV ? '1x00000000000000000000AA' : (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? ''

let carga: Promise<Api> | null = null
function cargar(): Promise<Api> {
  carga ??= new Promise<Api>((ok, mal) => {
    const s = document.createElement('script')
    s.src = URL_API
    s.async = true
    s.onload = () => window.turnstile ? ok(window.turnstile) : mal(new Error('turnstile'))
    s.onerror = () => { s.remove(); mal(new Error('turnstile')) }
    document.head.append(s)
  }).catch(e => { carga = null; throw e })
  return carga
}

/** Cada token vale para un envío: para pedir otro, se vuelve a montar con otra `key`. */
export function Turnstile({ alCambiar, alFallar }: { alCambiar: (token: string | null) => void; alFallar: () => void }) {
  const hueco = useRef<HTMLDivElement>(null)
  const avisos = useRef({ alCambiar, alFallar })
  useEffect(() => { avisos.current = { alCambiar, alFallar } })

  useEffect(() => {
    let id: string | null = null, vivo = true
    if (!CLAVE) { avisos.current.alFallar(); return }
    cargar().then(api => {
      if (!vivo || !hueco.current) return
      id = api.render(hueco.current, {
        sitekey: CLAVE, language: 'es', appearance: 'interaction-only', size: 'flexible',
        callback: (t: string) => avisos.current.alCambiar(t),
        'expired-callback': () => avisos.current.alCambiar(null),
        'error-callback': () => { avisos.current.alCambiar(null); avisos.current.alFallar() },
      })
    }).catch(() => { if (vivo) avisos.current.alFallar() })
    return () => {
      vivo = false
      if (id) window.turnstile?.remove(id)
    }
  }, [])

  return <div ref={hueco} />
}
