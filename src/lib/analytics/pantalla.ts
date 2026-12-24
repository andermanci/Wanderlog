import { useEffect } from 'react'
import { create } from 'zustand'

/** Qué parte de la pantalla se está viendo, cuando la ruta sola no lo dice. */
export const usePantalla = create<{ parte: string | null }>(() => ({ parte: null }))

/** Solo el nombre de la parte: aquí no puede ir nunca nada que escriba la persona. */
export function useParteVista(parte: string | null) {
  useEffect(() => {
    usePantalla.setState({ parte })
    return () => usePantalla.setState({ parte: null })
  }, [parte])
}
