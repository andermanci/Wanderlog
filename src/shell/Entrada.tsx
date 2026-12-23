import { lazy } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { Arranque } from './guards'
import { StartRoute } from './RouteMemory'

const LandingPage = lazy(() => import('@/features/landing/LandingPage').then(m => ({ default: m.LandingPage })))

const instalada = () => window.matchMedia('(display-mode: standalone)').matches
  || (navigator as { standalone?: boolean }).standalone === true

/**
 * La dirección `/`. Con sesión, a tus viajes, como siempre. Sin ella, la
 * portada pública; salvo en la app instalada o sin conexión, donde lo único
 * útil es poder entrar (y la portada no está guardada en el dispositivo).
 * Desde el acceso se puede pedir a propósito (`state.portada`), también instalada.
 */
export function Entrada() {
  const { session, loading } = useAuthStore()
  const pedida = !!(useLocation().state as { portada?: boolean } | null)?.portada
  if (loading) return <Arranque />
  if (session) return <StartRoute />
  if ((instalada() && !pedida) || !navigator.onLine) return <Navigate to="/login" replace />
  return <LandingPage />
}
