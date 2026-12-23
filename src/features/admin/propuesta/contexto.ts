import { createContext, useContext } from 'react'
import type { Marcas } from '../../../../supabase/functions/_shared/propuesta'

export type Marcar = (cambio: (m: Marcas) => Partial<Marcas>) => void
/** Abre el mapa: en una vista, o en la de una opción concreta. */
export interface VerMapa { vista: (id: string) => (() => void) | undefined; opcion: (id: string) => (() => void) | undefined }
/** Lo que comparten todos los pasos: qué hay marcado, cómo se marca y si ya no se puede. */
export const Eligiendo = createContext<{ m: Marcas; marcar: Marcar; cerrada: boolean; cliente: boolean; pais: string; verMapa: VerMapa; nuevas: Set<string> } | null>(null)
export const useEligiendo = () => useContext(Eligiendo)!

export const sin = (r: Record<string, string>, k: string) => Object.fromEntries(Object.entries(r).filter(([x]) => x !== k))
