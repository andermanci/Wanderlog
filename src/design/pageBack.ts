import { create } from 'zustand'

// El «atrás» de la pantalla abierta. Lo declara <Page back=…> y lo pinta la barra
// superior cuando hay una que se hace cargo (la del viaje): así hay UNA sola
// flecha arriba, que siempre sube un nivel, en vez de dos flechas que van a
// sitios distintos (una a la actividad y otra, más grande, fuera del viaje).
export interface PageBack { to: string; label: string }

interface PageBackState {
  back: PageBack | null
  setBack: (back: PageBack | null) => void
  /** Cuántas barras montadas pintan el «atrás». Si no hay ninguna, lo pinta la página. */
  bars: number
  claim: () => () => void
}

export const usePageBack = create<PageBackState>()(set => ({
  back: null,
  setBack: back => set({ back }),
  bars: 0,
  claim: () => {
    set(s => ({ bars: s.bars + 1 }))
    return () => set(s => ({ bars: Math.max(0, s.bars - 1) }))
  },
}))
