import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import { leerTarifa, type Tarifa } from '../../../supabase/functions/_shared/tarifa'

const CLAVE = ['tarifa']

/** La tarifa de hoy. Sin ella no se enseña ningún precio: mejor ninguno que uno antiguo. */
export function useTarifa() {
  return useQuery({
    queryKey: CLAVE,
    staleTime: 60_000,
    queryFn: async (): Promise<Tarifa> => {
      const { data, error } = await supabase.rpc('tarifa_actual', {})
      if (error) throw error
      const t = leerTarifa(data)
      if (!t) throw new Error('Tarifa ilegible')
      return t
    },
  })
}

export function useGuardarTarifa() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (t: Tarifa) => {
      const { error } = await supabase.rpc('admin_pricing_update', { p_por_dia: t.porDia, p_minimo: t.minimo, p_personas: t.personas, p_persona_extra: t.personaExtra })
      if (error) throw error
    },
    onSuccess: (_x, t) => {
      qc.setQueryData(CLAVE, t)
      toast.success('Tarifa guardada')
    },
    onError: (e: unknown) => { toast.error((e as { message?: string } | null)?.message || 'No se ha podido guardar') },
  })
}
