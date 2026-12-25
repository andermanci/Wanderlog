// Crear una reunión de Google Meet en nombre de quien administra.
//
// Va aparte del inicio de sesión: el permiso se pide solo al pulsar el botón y
// solo alcanza a las reuniones creadas desde aquí. El token vive en memoria
// hasta que caduca; ni se guarda en el dispositivo ni pasa por el servidor.
import { enlaceMeet } from './llamada'

/** El mismo cliente con el que se entra en la app. Es público: va en la dirección al iniciar sesión. */
const CLIENTE = '224293294345-crmmefo00q25jekml9vrp2iuionq13tj.apps.googleusercontent.com'
const PERMISO = 'https://www.googleapis.com/auth/meetings.space.created'

interface Token { access_token?: string; expires_in?: number | string; scope?: string; error?: string }
interface Google {
  accounts: { oauth2: { initTokenClient: (x: {
    client_id: string; scope: string; prompt: string; login_hint?: string; include_granted_scopes: boolean
    callback: (t: Token) => void; error_callback: (e: { type?: string }) => void
  }) => { requestAccessToken: () => void } } }
}
const google = () => (window as unknown as { google?: Google }).google?.accounts?.oauth2

let cargando: Promise<void> | null = null
/** Se carga antes de pulsar: si no, el navegador bloquea la ventana de Google. */
export function cargarGoogle(): Promise<void> {
  if (google()) return Promise.resolve()
  cargando ??= new Promise<void>((bien, mal) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => bien()
    s.onerror = () => { cargando = null; s.remove(); mal(new Error('No se ha podido conectar con Google.')) }
    document.head.append(s)
  })
  return cargando
}

let token: { valor: string; hasta: number } | null = null

function pedirPermiso(correo?: string): Promise<string> {
  if (token && token.hasta > Date.now()) return Promise.resolve(token.valor)
  return new Promise((bien, mal) => {
    const oauth = google()
    if (!oauth) return mal(new Error('No se ha podido conectar con Google.'))
    oauth.initTokenClient({
      client_id: CLIENTE, scope: PERMISO, prompt: '', login_hint: correo, include_granted_scopes: false,
      callback: t => {
        if (!t.access_token || !t.scope?.split(' ').includes(PERMISO)) return mal(new Error('Google no ha dado permiso para crear la reunión.'))
        token = { valor: t.access_token, hasta: Date.now() + (Number(t.expires_in) - 60) * 1000 }
        bien(t.access_token)
      },
      error_callback: e => mal(new Error(e.type === 'popup_failed_to_open' ? 'El navegador ha bloqueado la ventana de Google. Permítela y vuelve a pulsar.' : 'La ventana de Google se ha cerrado sin terminar.')),
    }).requestAccessToken()
  })
}

/** Crea la reunión y devuelve su enlace. Los errores traen un mensaje para enseñar. */
export async function crearMeet(correo?: string): Promise<string> {
  const permiso = await pedirPermiso(correo)
  const r = await fetch('https://meet.googleapis.com/v2/spaces', { method: 'POST', headers: { Authorization: `Bearer ${permiso}`, 'Content-Type': 'application/json' }, body: '{}' })
    .catch(() => { throw new Error('No se ha podido conectar con Google Meet.') })
  const x = await r.json().catch(() => null) as { meetingUri?: string; error?: { message?: string; details?: { reason?: string }[] } } | null
  if (!r.ok) {
    if (r.status === 401) token = null
    if (x?.error?.details?.some(d => d.reason === 'SERVICE_DISABLED')) throw new Error('Falta activar «Google Meet REST API» en Google Cloud. Si la acabas de activar, espera unos minutos.')
    throw new Error(`Google Meet no ha creado la reunión (${r.status}${x?.error?.message ? `: ${x.error.message.slice(0, 200)}` : ''}).`)
  }
  const enlace = enlaceMeet(x?.meetingUri ?? '')
  if (!enlace) throw new Error('Google Meet no ha devuelto un enlace.')
  return enlace
}
