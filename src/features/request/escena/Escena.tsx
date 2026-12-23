import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { Motor } from './Motor'
import type { EstadoEscena } from './tipos'

interface Props {
  estado: EstadoEscena
  /** Nombre del destino, junto a la chincheta. */
  etiqueta: string
  /** Píxeles que tapa el panel por la derecha (escritorio). */
  tapado: number
  /** Píxeles que tapa el texto por abajo (portada en el móvil). */
  bajo: number
  /** Cuánto más deprisa pasa del globo a la isla. */
  prisa?: number
  alFallar: () => void
}

/** La escena 3D. Es decorativa: todo lo que cuenta está también en el formulario. */
export default function Escena({ estado, etiqueta, tapado, bajo, prisa = 1, alFallar }: Props) {
  const caja = useRef<HTMLDivElement>(null)
  const lienzo = useRef<HTMLCanvasElement>(null)
  const rotulo = useRef<HTMLDivElement>(null)
  const velo = useRef<HTMLDivElement>(null)
  const motor = useRef<Motor | null>(null)
  const inicial = useRef({ estado, tapado, bajo, prisa, alFallar })
  const [listo, setListo] = useState(false)

  useEffect(() => { inicial.current = { estado, tapado, bajo, prisa, alFallar } })

  useEffect(() => {
    const c = caja.current!
    let m: Motor
    try {
      m = new Motor({
        lienzo: lienzo.current!, etiqueta: rotulo.current!, velo: velo.current!,
        quieto: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        ligero: window.innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4,
        prisa: inicial.current.prisa,
        alListo: () => setListo(true),
        alFallar: () => inicial.current.alFallar(),
      })
    } catch {
      inicial.current.alFallar()
      return
    }
    motor.current = m
    const medir = () => m.medir(c.clientWidth, c.clientHeight, inicial.current.tapado, inicial.current.bajo)
    medir()
    m.poner(inicial.current.estado)
    const ro = new ResizeObserver(medir)
    ro.observe(c)
    const io = new IntersectionObserver(([e]) => m.pausar(!e.isIntersecting), { rootMargin: '-12% 0px' })
    io.observe(c)
    return () => { ro.disconnect(); io.disconnect(); m.destruir(); motor.current = null }
  }, [])

  useEffect(() => { motor.current?.poner(estado) }, [estado])
  useEffect(() => { const c = caja.current!; motor.current?.medir(c.clientWidth, c.clientHeight, tapado, bajo) }, [tapado, bajo])

  return (
    <div ref={caja} aria-hidden="true" className={cn('absolute inset-0 overflow-hidden transition-opacity duration-1000', listo ? 'opacity-100' : 'opacity-0')}>
      <canvas ref={lienzo} className="absolute inset-0 size-full cursor-grab touch-pan-y active:cursor-grabbing" />
      <div ref={rotulo} className="pointer-events-none absolute left-0 top-0 opacity-0 transition-opacity duration-300">
        <span className="on-photo absolute left-0 top-3 -translate-x-1/2 whitespace-nowrap rounded-full px-3.5 py-1.5 font-serif text-lg font-medium leading-tight">{etiqueta}</span>
      </div>
      <div ref={velo} className="pointer-events-none absolute inset-0 bg-[#f4f1ee] opacity-0" />
    </div>
  )
}
