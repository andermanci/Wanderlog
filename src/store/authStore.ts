import { create } from 'zustand'
import type { Session, User } from '@supabase/supabase-js'
import type { Profile } from '@/types/database'

interface AuthState {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  /** Ha cerrado sesión a propósito (no es que haya llegado sin ella). */
  salida: boolean
  marcarSalida: () => void
  setSession: (session: Session | null) => void
  setProfile: (profile: Profile | null) => void
  setLoading: (loading: boolean) => void
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  profile: null,
  loading: true,
  salida: false,
  marcarSalida: () => set({ salida: true }),
  setSession: (session) => set(s => ({ session, user: session?.user ?? null, salida: session ? false : s.salida })),
  setProfile: (profile) => set({ profile }),
  setLoading: (loading) => set({ loading }),
}))
