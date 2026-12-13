import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Lo que comparten la lista de días y el mapa del Plan, que son hermanos y no
// se pasan props: qué actividad se está señalando, qué se quiere ver en el mapa
// y de qué día se dibuja el recorrido.
//
// La VISTA (días / ideas / mapa) no vive aquí sino en la URL (`?tab=` y
// `?vista=mapa`), para que se pueda enlazar y sobreviva a recargar.

export type MapFocus =
  | { kind: 'activity'; id: string }
  | { kind: 'place'; id: string }

interface PlanState {
  /** Actividad bajo el ratón en la lista (o su pin en el mapa): se resalta en el otro lado. */
  hoveredActivityId: string | null
  setHoveredActivity: (id: string | null) => void
  /** Algo que el mapa debe centrar y destacar. `nonce` cambia en cada petición para poder repetirla. */
  focus: (MapFocus & { nonce: number }) | null
  focusOnMap: (focus: MapFocus | null) => void
  /** Día cuyo recorrido se dibuja en el mapa: su id, o 'all' para todo el viaje. */
  mapDayId: string
  setMapDay: (dayId: string) => void
  /**
   * Escritorio: el usuario ha recogido el mapa para dar todo el ancho al plan.
   * Es una preferencia: se recuerda en el dispositivo.
   */
  mapHidden: boolean
  setMapHidden: (hidden: boolean) => void
  /**
   * El mapa está recogido pero algo lo ha pedido (ver un sitio, el recorrido,
   * buscar): se enseña mientras tanto, sin cambiar la preferencia. Volver a
   * recogerlo lo apaga, y al recargar manda otra vez la preferencia.
   */
  mapPeek: boolean
  peekMap: () => void
  /**
   * «Ver como», por viaje: el viajero que usa este dispositivo. Cuando el grupo
   * se separa, su rama se ve entera y las demás, resumidas. Sin elegir, todo.
   */
  viewAs: Record<string, string>
  setViewAs: (tripId: string, travelerId: string | null) => void
}

export const usePlanStore = create<PlanState>()(persist(set => ({
  hoveredActivityId: null,
  setHoveredActivity: id => set({ hoveredActivityId: id }),
  focus: null,
  // Pedir «ver en el mapa» con el mapa recogido lo saca: si no, el botón no haría nada.
  focusOnMap: focus => set(focus ? { focus: { ...focus, nonce: Date.now() }, mapPeek: true } : { focus: null }),
  mapDayId: 'all',
  setMapDay: mapDayId => set({ mapDayId }),
  mapHidden: false,
  setMapHidden: mapHidden => set({ mapHidden, mapPeek: false }),
  mapPeek: false,
  peekMap: () => set({ mapPeek: true }),
  viewAs: {},
  setViewAs: (tripId, travelerId) => set(s => {
    const next = { ...s.viewAs }
    if (travelerId) next[tripId] = travelerId
    else delete next[tripId]
    return { viewAs: next }
  }),
}), {
  name: 'wanderlog-plan-map',
  // Solo la preferencia: lo demás es estado del momento.
  partialize: s => ({ mapHidden: s.mapHidden, viewAs: s.viewAs }),
}))
