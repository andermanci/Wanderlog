import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Check, ShieldCheck, X } from 'lucide-react'
import { Button, Spinner } from '@/design'
import { supabase } from '@/lib/supabase'
import { rememberPendingConsent } from '@/lib/pendingConsent'
import { useAuthStore } from '@/store/authStore'
import { PantallaAcceso } from './piezas'

interface Peticion { id: string; app: string; destino: string }

/**
 * Pantalla de permiso para una aplicación externa (el conector de Claude).
 * Supabase Auth manda aquí con `?authorization_id=` cuando esa aplicación pide
 * entrar en la cuenta; aquí se enseña quién lo pide y se aprueba o se deniega.
 */
export function ConsentPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const authorizationId = params.get('authorization_id')
  const { session, loading: authLoading } = useAuthStore()
  const [peticion, setPeticion] = useState<Peticion | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState<'si' | 'no' | null>(null)

  useEffect(() => {
    if (!authorizationId || authLoading) return
    if (!session) {
      // Sin sesión: se entra primero y AuthCallback devuelve aquí.
      rememberPendingConsent(authorizationId)
      navigate('/login', { replace: true })
      return
    }
    let vivo = true
    supabase.auth.oauth.getAuthorizationDetails(authorizationId).then(({ data, error }) => {
      if (!vivo) return
      if (error || !data) { setError('Esta petición de acceso ha caducado o no es válida. Vuelve a Claude y conecta de nuevo.'); return }
      // Ya se había dado permiso a esta aplicación: se vuelve a ella sin preguntar otra vez.
      if (!('authorization_id' in data)) { window.location.href = data.redirect_url; return }
      let destino = data.redirect_uri
      try { destino = new URL(data.redirect_uri).hostname } catch { /* se enseña tal cual */ }
      setPeticion({ id: data.authorization_id, app: data.client.name || 'Una aplicación', destino })
    })
    return () => { vivo = false }
  }, [authorizationId, authLoading, session, navigate])

  async function decidir(permitir: boolean) {
    if (!peticion) return
    setEnviando(permitir ? 'si' : 'no')
    const { data, error } = permitir
      ? await supabase.auth.oauth.approveAuthorization(peticion.id)
      : await supabase.auth.oauth.denyAuthorization(peticion.id)
    if (error || !data) { setEnviando(null); setError('No se ha podido completar. Vuelve a Claude e inténtalo de nuevo.'); return }
    window.location.href = data.redirect_url
  }

  return (
    <PantallaAcceso
      titular={
        <p className="max-w-md font-serif text-3xl font-medium leading-[1.08] tracking-tight md:text-5xl">
          Tus viajes, también desde Claude.
        </p>
      }
    >
      {!authorizationId || error ? (
        <div>
          <p className="eyebrow">Conectar una aplicación</p>
          <h1 className="title-hero mt-1.5">No se puede conectar</h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">
            {error ?? 'Falta la petición de acceso. Empieza la conexión desde Claude.'}
          </p>
          <Button variant="outline" className="mt-6" onClick={() => navigate('/dashboard')}>Ir a mis viajes</Button>
        </div>
      ) : !peticion ? (
        <div className="flex items-center gap-3 text-muted-foreground"><Spinner className="size-5" label="Cargando" /> Comprobando la petición…</div>
      ) : (
        <div>
          <p className="eyebrow">Conectar una aplicación</p>
          <h1 className="title-hero mt-1.5">{peticion.app} quiere entrar en tus viajes</h1>
          <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">
            Has iniciado sesión como <strong className="font-medium text-foreground">{session?.user.email}</strong>.
            Al terminar volverás a <strong className="font-medium text-foreground">{peticion.destino}</strong>.
          </p>

          <ul className="mt-6 space-y-3 rounded-2xl bg-sunken p-4 text-[0.9375rem]">
            <li className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> Ver tus viajes y los que comparten contigo.</li>
            <li className="flex gap-3"><Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> Crear viajes y añadir, cambiar o borrar actividades, sitios, reservas, gastos y demás.</li>
            <li className="flex gap-3"><X className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden /> No puede borrar viajes: eso solo se hace aquí, en la app.</li>
          </ul>

          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Button variant="primary" className="sm:flex-1" loading={enviando === 'si'} disabled={!!enviando} onClick={() => decidir(true)}>
              <ShieldCheck /> Permitir
            </Button>
            <Button variant="outline" className="sm:flex-1" loading={enviando === 'no'} disabled={!!enviando} onClick={() => decidir(false)}>
              Cancelar
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Dalo solo si has empezado tú la conexión desde Claude. Puedes retirarlo cuando quieras desconectando el conector.
          </p>
        </div>
      )}
    </PantallaAcceso>
  )
}
