// Petición de acceso de una aplicación externa (el conector de Claude) que se
// estaba autorizando cuando hizo falta iniciar sesión. Igual que con las
// invitaciones (pendingInvite.ts): al volver del login se aterriza siempre en
// /auth/callback, que la lee para devolver a /oauth/consent.
const KEY = 'wanderlog:pending-consent'
// Supabase caduca la petición a los pocos minutos: una más vieja ya no sirve.
const MAX_AGE_MS = 15 * 60 * 1000

export const rememberPendingConsent = (authorizationId: string) => {
  try { localStorage.setItem(KEY, JSON.stringify({ id: authorizationId, at: Date.now() })) } catch { /* modo privado */ }
}

// La devuelve y la borra, para que un acceso normal posterior no acabe aquí.
export const takePendingConsent = (): string | null => {
  try {
    const raw = localStorage.getItem(KEY)
    localStorage.removeItem(KEY)
    if (!raw) return null
    const { id, at } = JSON.parse(raw) as { id?: string; at?: number }
    return id && at && Date.now() - at < MAX_AGE_MS ? id : null
  } catch {
    return null
  }
}
