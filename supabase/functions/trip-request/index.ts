// Supabase Edge Function: trip-request
// Recibe el formulario público /solicitar, guarda la solicitud y avisa por
// correo a quien administra. NO genera ningún viaje: eso empieza cuando se
// acepta en /admin/solicitudes.
//
// La llama cualquiera, sin cuenta. Lo que la protege: Turnstile, el campo
// trampa y los topes de trip_request_create (3 al día por correo, 40 en total).
// No se guarda ni se registra la IP: lo promete la página de privacidad.
//
// Tampoco se escribe al cliente. Un formulario público que manda correos a la
// dirección que le digan sirve para hacer spam en nuestro nombre.
//
// Deploy: supabase functions deploy trip-request
// Secretos: TURNSTILE_SECRET, GMAIL_USER, GMAIL_APP_PASSWORD, APP_URL y,
//   opcional, REQUESTS_NOTIFY_EMAIL (si falta, se avisa a GMAIL_USER).

import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { enviarCorreo, escapeHtml, remitente } from '../_shared/mail.ts'
import { MARCA } from '../_shared/marca.ts'
import {
  limpiarRespuestas, primerPendiente, sinContacto, textoDestino, textoFechas, textoGrupo, textoPresupuesto, type Respuestas,
} from '../_shared/tripRequest.ts'

const TURNSTILE_SECRET = Deno.env.get('TURNSTILE_SECRET') ?? ''
const AVISAR_A = Deno.env.get('REQUESTS_NOTIFY_EMAIL') || remitente
const APP_URL = (Deno.env.get('APP_URL') ?? '').replace(/\/$/, '')
// La demo comparte base de datos y funciones, pero el panel de solicitudes puede
// estar solo en ella: el enlace del correo vuelve a la web desde la que se envió.
const DEMO = 'https://demo--ajviajes.netlify.app'
const MAX_CUERPO = 40_000

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

const esUuid = (x: unknown): x is string =>
  typeof x === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)

// Una sesión de administración vale como prueba de que no es un robot, y permite
// probar el recorrido entero antes de abrir el formulario al público. Los tokens
// de aplicaciones OAuth (el conector de Claude, con `client_id`) no valen.
async function esAdmin(req: Request, db: SupabaseClient): Promise<boolean> {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  let datos: { role?: string; client_id?: string }
  try {
    datos = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
  } catch { return false }
  if (datos.role !== 'authenticated' || datos.client_id) return false
  // Lo de arriba solo descarta; quien valida la firma es getUser.
  const { data: { user } } = await db.auth.getUser(jwt)
  if (!user) return false
  const { data, error } = await db.from('app_admins').select('user_id').eq('user_id', user.id).maybeSingle()
  if (error) throw error
  return !!data
}

async function esPersona(token: unknown): Promise<boolean> {
  if (typeof token !== 'string' || !token || token.length > 2048) return false
  const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: TURNSTILE_SECRET, response: token }),
    signal: AbortSignal.timeout(8000),
  })
  return (await res.json()).success === true
}

// Solo el resumen: ni alergias, ni movilidad, ni textos libres largos. Un buzón
// no es sitio para datos de salud; las respuestas enteras están en el panel.
async function avisar(id: string, r: Respuestas, web: string) {
  const url = web ? `${web}/admin/solicitudes/${id}` : ''
  const filas: [string, string][] = [
    ['Destino', textoDestino(r)], ['Fechas', textoFechas(r)], ['Grupo', textoGrupo(r)], ['Presupuesto', textoPresupuesto(r)],
    ['Contacto', [r.correo, r.telefono].filter(Boolean).join(' · ')],
  ]
  const pie = 'No se ha creado ningún viaje. Ábrela para leerla entera y decidir si la aceptas. Si respondes a este correo, le escribes al cliente.'
  const html = `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px 12px;background:#f6f4f1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1c1917">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" width="520" style="width:100%;max-width:520px;background:#fffdfb;border:1px solid #e7e2dc;border-radius:16px;padding:32px">
    <tr><td colspan="2" style="padding:0 0 8px;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#8a8178">${MARCA}</td></tr>
    <tr><td colspan="2" style="padding:0 0 20px;font-size:22px;line-height:1.3;font-weight:600">${escapeHtml(r.nombre)} quiere que le prepares un viaje</td></tr>
    ${filas.map(([k, v]) => `<tr><td valign="top" style="padding:0 16px 10px 0;font-size:14px;color:#8a8178;white-space:nowrap">${k}</td><td style="padding:0 0 10px;font-size:15px;width:100%">${escapeHtml(v)}</td></tr>`).join('\n    ')}
    ${url ? `<tr><td colspan="2" style="padding:14px 0 20px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#1c1917;color:#fffdfb;text-decoration:none;font-size:16px;font-weight:500;padding:14px 28px;border-radius:10px">Ver la solicitud</a></td></tr>` : ''}
    <tr><td colspan="2" style="padding-top:16px;border-top:1px solid #e7e2dc;font-size:13px;line-height:1.5;color:#6b6259">${pie}</td></tr>
  </table>
</body></html>`
  await enviarCorreo({
    to: AVISAR_A,
    // Si el correo es raro, mejor un aviso sin «responder» que ningún aviso.
    replyTo: /^[\w.+-]+@[\w.-]+$/.test(r.correo) ? r.correo : undefined,
    subject: `Nueva solicitud: ${textoDestino(r)}, ${r.nombre}`.slice(0, 150),
    text: [`${r.nombre} quiere que le prepares un viaje.`, '', ...filas.map(([k, v]) => `${k}: ${v}`), '', url, '', pie].join('\n'),
    html,
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405)
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const admin = await esAdmin(req, db)

    // Sin antispam no se abre al público: mejor cerrado que coladero.
    if (!TURNSTILE_SECRET && !admin) {
      console.error('[trip-request] falta TURNSTILE_SECRET')
      return json({ error: 'El formulario todavía no está abierto.' }, 503)
    }

    const crudo = await req.text()
    if (crudo.length > MAX_CUERPO) return json({ error: 'La solicitud es demasiado larga.' }, 413)
    let cuerpo: Record<string, unknown> | null = null
    try { cuerpo = JSON.parse(crudo) } catch { /* se contesta abajo */ }
    if (!cuerpo || typeof cuerpo !== 'object' || !esUuid(cuerpo.id)) return json({ error: 'Solicitud no válida.' }, 400)

    // Campo trampa: invisible, solo lo rellena un robot. Se contesta con error y
    // no con un «recibido» falso, por si alguna vez lo rellena una persona.
    if (cuerpo.web) return json({ error: 'No se ha podido enviar. Recarga la página e inténtalo otra vez.' }, 400)

    const r = limpiarRespuestas(cuerpo.respuestas)
    // Margen de medio día: «hoy» del cliente puede ir por detrás del de aquí.
    const hoy = new Date(Date.now() - 12 * 3600 * 1000).toISOString().slice(0, 10)
    const pendiente = primerPendiente(r, hoy)
    if (pendiente) return json({ error: pendiente.motivo }, 400)

    if (!admin && !await esPersona(cuerpo.token)) {
      return json({ error: 'No hemos podido comprobar que eres una persona. Espera un momento y vuelve a pulsar.' }, 403)
    }

    const id = cuerpo.id.toLowerCase()
    const { data: resultado, error } = await db.rpc('trip_request_create', {
      p_id: id, p_nombre: r.nombre, p_correo: r.correo, p_telefono: r.telefono,
      p_answers: sinContacto(r), p_salud: r.consienteSalud && !!(r.dieta || r.movilidad),
    })
    if (error) throw error
    if (resultado === 'tope_correo') return json({ error: 'Ya tenemos varias solicitudes tuyas de hoy. Te contestamos por correo.' }, 429)
    if (resultado === 'tope_dia') return json({ error: 'Hoy hemos recibido muchas solicitudes. Vuelve a intentarlo mañana.' }, 429)

    if (resultado === 'creada') {
      // Ya está guardada: si el correo falla, se ve igual en el panel.
      const aviso = avisar(id, r, req.headers.get('Origin') === DEMO ? DEMO : APP_URL)
        .then(() => db.rpc('trip_request_notified', { p_id: id }))
        .then(({ error }) => { if (error) throw error })
        .catch(e => console.error('[trip-request] aviso sin enviar', id, e instanceof Error ? e.message : e))
      const runtime = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime
      if (runtime) runtime.waitUntil(aviso)
      else await aviso
    }
    return json({ ok: true })
  } catch (e) {
    console.error('[trip-request]', e instanceof Error ? e.message : e)
    return json({ error: 'No se ha podido enviar. Inténtalo otra vez en un momento.' }, 500)
  }
})
