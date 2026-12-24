import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '@/lib/supabase'
import type { TripBooking } from '@/types/database'

// Lo que queda por reservar (069). Lo ya reservado —localizadores, billetes—
// vive en la cartera (documents).

export const bookingKeys = {
  all: (tripId: string) => ['bookings', tripId] as const,
}

export async function fetchBookings(tripId: string): Promise<TripBooking[]> {
  const { data, error } = await supabase
    .from('trip_bookings').select('*').eq('trip_id', tripId)
    .order('order_index').order('created_at')
  if (error) throw error
  return data ?? []
}

/** `alVolver`: se releen al volver a la pestaña, por si Claude las ha cambiado mientras. */
export function useBookings(tripId: string, alVolver = false) {
  return useQuery({ queryKey: bookingKeys.all(tripId), enabled: !!tripId, queryFn: () => fetchBookings(tripId), ...(alVolver && { refetchOnWindowFocus: 'always', refetchOnMount: 'always' }) })
}

/** Marcar como reservada. Por RPC: también lo hace quien solo puede ver el viaje. */
export function useSetBookingDone(tripId: string) {
  const qc = useQueryClient()
  const key = bookingKeys.all(tripId)
  return useMutation({
    mutationFn: async ({ id, done }: { id: string; done: boolean }) => {
      const { error } = await supabase.rpc('set_booking_done', { p_booking_id: id, p_done: done })
      if (error) throw error
    },
    onMutate: async ({ id, done }) => {
      await qc.cancelQueries({ queryKey: key })
      const prev = qc.getQueryData<TripBooking[]>(key)
      qc.setQueryData<TripBooking[]>(key, old =>
        old?.map(b => b.id === id ? { ...b, booked_at: done ? new Date().toISOString() : null } : b))
      return { prev }
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev)
      toast.error('No se ha podido guardar. Comprueba la conexión y prueba otra vez.')
    },
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  })
}

export type BookingValues = Omit<TripBooking, 'id' | 'trip_id' | 'booked_at' | 'created_at' | 'activity_id' | 'order_index'>

/** Crear (sin id) o cambiar una reserva pendiente. */
export function useSaveBooking(tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, values, order }: { id?: string; values: BookingValues; order: number }) => {
      const { error } = id
        ? await supabase.from('trip_bookings').update(values).eq('id', id)
        : await supabase.from('trip_bookings').insert({ ...values, trip_id: tripId, order_index: order })
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: bookingKeys.all(tripId) }),
    onError: () => toast.error('No se ha podido guardar la reserva'),
  })
}

export function useDeleteBooking(tripId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('trip_bookings').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: bookingKeys.all(tripId) }),
    onError: () => toast.error('No se ha podido borrar la reserva'),
  })
}
