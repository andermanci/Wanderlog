// Envío de correo por el SMTP de Gmail, compartido por las funciones que mandan
// avisos. Secretos: GMAIL_USER y GMAIL_APP_PASSWORD (contraseña de aplicación).
import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts'
import { MARCA } from './marca.ts'

const GMAIL_USER = Deno.env.get('GMAIL_USER') ?? ''
const GMAIL_APP_PASSWORD = Deno.env.get('GMAIL_APP_PASSWORD') ?? ''

export const remitente = GMAIL_USER
export const hayCorreo = () => !!GMAIL_USER && !!GMAIL_APP_PASSWORD

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export async function enviarCorreo(m: { to: string; replyTo?: string; subject: string; text: string; html: string }) {
  if (!hayCorreo()) throw new Error('Falta GMAIL_USER / GMAIL_APP_PASSWORD')
  const client = new SMTPClient({
    connection: {
      hostname: 'smtp.gmail.com',
      port: 465,
      tls: true,
      auth: { username: GMAIL_USER, password: GMAIL_APP_PASSWORD },
    },
  })
  try {
    await client.send({
      from: `${MARCA} <${GMAIL_USER}>`,
      to: m.to, replyTo: m.replyTo, subject: m.subject, content: m.text, html: m.html,
    })
  } finally {
    // Ojo: close() no siempre devuelve promesa, así que un `.catch()` encadenado
    // revienta AQUÍ y se lleva por delante la respuesta (500 sin cuerpo).
    try { await client.close() } catch { /* la conexión ya se cerró sola */ }
  }
}
