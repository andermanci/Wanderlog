import { supabase } from '@/lib/supabase'
import type { Respuestas } from '../../../supabase/functions/_shared/tripRequest'

/** Modo prueba: en local (salvo VITE_SOLICITUD_REAL=1) y en la demo de Netlify. */
export const DE_PRUEBA = import.meta.env.VITE_SOLICITUD_PRUEBA === '1'
  || (import.meta.env.DEV && import.meta.env.VITE_SOLICITUD_REAL !== '1')

// En la demo sí se envía cuando quien rellena administra la app: así se puede
// probar el recorrido entero sin abrir el formulario a desconocidos. La función
// lo comprueba por su cuenta; esto solo evita mandarle los datos para nada.
async function pruebaConAdmin(): Promise<boolean> {
  if (import.meta.env.VITE_SOLICITUD_PRUEBA !== '1') return false
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return false
  const { data, error } = await supabase.rpc('is_platform_admin')
  if (error) throw new Error('No se ha podido comprobar tu cuenta. Revisa la conexión e inténtalo otra vez.')
  return data === true
}

/**
 * Manda la solicitud. El `id` lo pone el navegador: pulsar dos veces, o
 * reintentar tras un corte, no crea dos solicitudes.
 *
 * En modo prueba, si no eres administrador, no se envía nada y la pantalla
 * final lo dice.
 */
export async function enviarSolicitud(id: string, respuestas: Respuestas, token: string | null, web: string): Promise<{ prueba: boolean }> {
  if (DE_PRUEBA && !await pruebaConAdmin()) {
    await new Promise(ok => setTimeout(ok, 700))
    return { prueba: true }
  }
  const { data, error } = await supabase.functions.invoke('trip-request', { body: { id, respuestas, token, web } })
  if (error) {
    const res = (error as { context?: Response }).context
    const cuerpo = res instanceof Response ? await res.json().catch(() => null) as { error?: string } | null : null
    throw new Error(cuerpo?.error ?? 'No se ha podido enviar. Revisa la conexión e inténtalo otra vez.')
  }
  if (data?.error) throw new Error(data.error)
  return { prueba: false }
}
