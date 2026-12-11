import { useCallback, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { hasPlacesSearch, searchPlaces } from '@/lib/googlePlaces'
import type { WMap } from '@/features/maps'
import type { PlaceResult } from './types'

/**
 * El buscador de sitios del mapa (Places Text Search, con su caché). Solo busca
 * cuando la persona lo pide (Enter o el botón), nunca mientras escribe.
 * `onResults` recibe lo encontrado para que el mapa lo encuadre y seleccione.
 */
export function useMapSearch(map: WMap | null, onResults: (results: PlaceResult[]) => void) {
  const qc = useQueryClient()
  const [input, setInput] = useState('')
  const [results, setResults] = useState<PlaceResult[]>([])
  const [searching, setSearching] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const search = useCallback(async () => {
    const q = input.trim()
    // Oculta el teclado del móvil al lanzar la búsqueda.
    inputRef.current?.blur()
    if (!q) return
    if (!hasPlacesSearch) {
      toast.error('El buscador de sitios no está configurado en esta instalación.')
      return
    }
    const center = map?.getCenter()
    setSearching(true)
    try {
      // Text Search es el SKU más caro de Google: la misma búsqueda desde el
      // mismo sitio no se vuelve a pagar (la caché está persistida, ver App.tsx).
      // El centro se redondea para que un pelín de scroll no invalide la caché.
      const bias = center ? { lat: +center.lat.toFixed(2), lng: +center.lng.toFixed(2) } : null
      const hits = await qc.fetchQuery({
        queryKey: ['placeSearch', q.toLowerCase(), bias] as const,
        // Lo único que sigue yendo a Google (ver lib/googlePlaces): se carga al buscar.
        queryFn: (): Promise<PlaceResult[]> => searchPlaces(q, { bias, max: 12, details: true }),
        staleTime: Infinity,
        gcTime: 1000 * 60 * 60 * 24,
      })
      setResults(hits)
      onResults(hits)
      if (hits.length === 0) toast.info('No hemos encontrado nada con esa búsqueda')
    } catch (e) {
      console.error('[map] búsqueda de sitios:', e)
      setResults([])
      toast.error('No se han podido buscar lugares')
    } finally {
      setSearching(false)
    }
  }, [input, map, qc, onResults])

  /** Quita los resultados y vacía el campo. */
  const clear = useCallback(() => {
    setResults([])
    setInput('')
  }, [])

  return { input, setInput, results, searching, search, clear, inputRef }
}
