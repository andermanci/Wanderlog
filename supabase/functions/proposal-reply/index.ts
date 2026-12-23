// Supabase Edge Function: proposal-reply
// El cliente ha enviado su respuesta a la propuesta: avisa por correo a quien
// administra. La respuesta ya está guardada (client_proposal_answer); esto solo
// avisa, y no lleva lo que ha contestado.
//
// La llama cualquiera con el enlace. client_proposal_notice solo contesta si el
// enlace vale y hay una respuesta sin avisar, y como mucho cada diez minutos.
//
// Deploy: supabase functions deploy proposal-reply --no-verify-jwt
// Secretos: los mismos que trip-request, sin TURNSTILE_SECRET.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { enviarCorreo, escapeHtml, remitente } from '../_shared/mail.ts'
import { MARCA } from '../_shared/marca.ts'

const AVISAR_A = Deno.env.get('REQUESTS_NOTIFY_EMAIL') || remitente
const APP_URL = (Deno.env.get('APP_URL') ?? '').replace(/\/$/, '')
const DEMO = 'https://demo--ajviajes.netlify.app'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405)
  try {
    const crudo = await req.text()
    let token: unknown
    try { token = crudo.length < 500 ? JSON.parse(crudo)?.token : null } catch { /* se contesta abajo */ }
    if (typeof token !== 'string' || !/^[0-9a-f]{64}$/.test(token)) return json({ error: 'Enlace no válido.' }, 400)

    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data, error } = await db.rpc('client_proposal_notice', { p_token: token })
    if (error) throw error
    const x = (data as { request_id: string; nombre: string; titulo: string | null }[])[0]
    // Lo mismo haya o no aviso: no se cuenta si un enlace existe.
    if (!x) return json({ ok: true })

    const web = req.headers.get('Origin') === DEMO ? DEMO : APP_URL
    const url = web ? `${web}/admin/solicitudes/${x.request_id}/propuesta?paso=aviso` : ''
    const titulo = x.titulo || 'su viaje'
    const pie = 'Claude todavía no la ha visto: léela y pásala a tu selección si te encaja.'
    await enviarCorreo({
      to: AVISAR_A,
      subject: `${x.nombre} ha contestado a la propuesta: ${titulo}`.replace(/\s+/g, ' ').slice(0, 150),
      text: [`${x.nombre} ha contestado a la propuesta «${titulo}».`, '', url, '', pie].join('\n'),
      html: `<!doctype html>
<html lang="es"><body style="margin:0;padding:24px 12px;background:#f6f4f1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:#1c1917">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" width="520" style="width:100%;max-width:520px;background:#fffdfb;border:1px solid #e7e2dc;border-radius:16px;padding:32px">
    <tr><td style="padding:0 0 8px;font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#8a8178">${MARCA}</td></tr>
    <tr><td style="padding:0 0 8px;font-size:22px;line-height:1.3;font-weight:600">${escapeHtml(x.nombre)} ha contestado a la propuesta</td></tr>
    <tr><td style="padding:0 0 20px;font-size:15px">${escapeHtml(titulo)}</td></tr>
    ${url ? `<tr><td style="padding:0 0 20px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#1c1917;color:#fffdfb;text-decoration:none;font-size:16px;font-weight:500;padding:14px 28px;border-radius:10px">Ver lo que ha elegido</a></td></tr>` : ''}
    <tr><td style="padding-top:16px;border-top:1px solid #e7e2dc;font-size:13px;line-height:1.5;color:#6b6259">${pie}</td></tr>
  </table>
</body></html>`,
    })
    return json({ ok: true })
  } catch (e) {
    console.error('[proposal-reply]', e instanceof Error ? e.message : e)
    return json({ error: 'No se ha podido avisar.' }, 500)
  }
})
