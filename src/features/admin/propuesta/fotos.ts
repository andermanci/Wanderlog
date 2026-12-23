import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { placePhoto, searchPlaces } from '@/lib/googlePlaces'
import { copyPlacePhoto } from '@/lib/queries/itinerary'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/store/authStore'
import { km, type Punto } from '../../../../supabase/functions/_shared/ruta'

// Las fotos de la propuesta. Cada una se le pide a Google UNA vez: se copia a
// nuestro almacenamiento con un nombre fijo (el del sitio) y desde entonces sale
// de ahí, también en otras propuestas que pasen por el mismo sitio.

export interface Sitio {
  place_id?: string | null
  /** Sin place_id: qué buscar. */
  busca?: string | null
  /** Dónde tiene que estar lo que se encuentre, y a cuántos km como mucho. */
  cerca?: Punto | null
  radio?: number
  /** Un hotel: tiene que parecerse el nombre, no vale el de al lado. */
  nombre?: string
}

const llano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
const claveDe = (s: Sitio) => s.place_id ? s.place_id.replace(/[^\w-]/g, '') : s.busca ? `b-${llano(s.busca).replace(/[^a-z0-9]+/g, '-').slice(0, 90)}` : ''
const VACIAS = new Set(['hotel', 'hotels', 'resort', 'homestay', 'hostel', 'villa', 'villas', 'boutique', 'the', 'and', 'spa'])
const palabras = (s: string) => llano(s).split(/[^a-z0-9]+/).filter(p => p.length > 2 && !VACIAS.has(p))
const parecido = (a: string, b: string) => { const x = palabras(a), y = new Set(palabras(b)); return x.length > 0 && x.filter(p => y.has(p)).length >= Math.ceil(x.length / 2) }

const SIN_FOTO = 'propuesta-sin-foto'
const sinFoto = (): string[] => { try { return JSON.parse(localStorage.getItem(SIN_FOTO) ?? '[]') } catch { return [] } }

const guardadas = (qc: QueryClient, carpeta: string) => qc.fetchQuery({
  queryKey: ['admin', 'fotos', carpeta], staleTime: Infinity,
  queryFn: async () => {
    const { data, error } = await supabase.storage.from('attachments').list(carpeta, { limit: 1000 })
    if (error) throw error
    return data.map(f => f.name)
  },
})

// De cuatro en cuatro: un viaje largo son decenas, y Google corta las ráfagas.
let libres = 4
const cola: (() => void)[] = []
async function turno<T>(f: () => Promise<T>): Promise<T> {
  if (libres > 0) libres--
  else await new Promise<void>(r => cola.push(r))
  try { return await f() } finally { const otro = cola.shift(); if (otro) otro(); else libres++ }
}

async function deGoogle(s: Sitio): Promise<string | null> {
  if (s.place_id) return placePhoto(s.place_id)
  const [h] = await searchPlaces(s.busca!, { bias: s.cerca, max: 1, photos: true })
  if (!h || (s.cerca && km(s.cerca, h) > (s.radio ?? 5)) || (s.nombre && !parecido(s.nombre, h.name))) return null
  return h.photoUrl ?? null
}

/** La foto de un sitio: undefined mientras se busca, null si no hay. */
export function useFoto(s: Sitio): string | null | undefined {
  const qc = useQueryClient(), uid = useAuthStore(x => x.user?.id), clave = claveDe(s)
  const { data, isPending } = useQuery({
    queryKey: ['admin', 'foto', clave], enabled: !!clave && !!uid, staleTime: Infinity, gcTime: Infinity, retry: false,
    queryFn: async () => {
      const carpeta = `${uid}/propuestas`, path = `${carpeta}/${clave}`
      if ((await guardadas(qc, carpeta)).includes(clave)) return supabase.storage.from('attachments').getPublicUrl(path).data.publicUrl
      if (sinFoto().includes(clave)) return null
      return turno(async () => {
        const uri = await deGoogle(s)
        if (uri) return copyPlacePhoto(uri, path)
        localStorage.setItem(SIN_FOTO, JSON.stringify([...sinFoto(), clave].slice(-400)))
        return null
      })
    },
  })
  return !clave ? null : isPending ? undefined : data ?? null
}
