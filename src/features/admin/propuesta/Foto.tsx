import { useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, MapPin, type LucideIcon } from 'lucide-react'
import { Photo } from '@/design'
import { cn } from '@/lib/utils'
import { useFoto, type Sitio } from './fotos'

function Hueco({ icono: Icono = MapPin, className }: { icono?: LucideIcon; className?: string }) {
  return <span className={cn('grid place-items-center bg-linear-to-br from-primary-soft to-secondary text-accent-foreground', className)}><Icono className="size-[clamp(1.25rem,30%,2.25rem)] opacity-60" aria-hidden="true" /></span>
}

/** La foto de un sitio. Sin foto, un hueco con su icono: nunca la de otro lugar. */
export function FotoSitio({ sitio, icono, className }: { sitio: Sitio; icono?: LucideIcon; className?: string }) {
  const url = useFoto(sitio)
  if (url === undefined) return <span className={cn('block animate-pulse bg-secondary', className)} />
  return <Photo src={url} alt="" loading="lazy" className={cn('object-cover', className)} fallback={<Hueco icono={icono} className={className} />} />
}

/** Varias fotos del mismo sitio, para pasarlas. Con una o ninguna, la foto y ya. */
export function Galeria({ fotos, sitio, icono, nombre, className, children }: { fotos: string[]; sitio: Sitio; icono?: LucideIcon; nombre: string; className?: string; children?: ReactNode }) {
  const [i, setI] = useState(0)
  const mover = (n: number) => setI(x => (x + n + fotos.length) % fotos.length)
  const boton = 'absolute top-1/2 z-10 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/65'
  return (
    <div className={cn('relative overflow-hidden', className)}>
      {fotos.length
        ? <Photo key={fotos[i]} src={fotos[i]} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full animate-fade-in object-cover" fallback={<FotoSitio sitio={sitio} icono={icono} className="size-full" />} />
        : <FotoSitio sitio={sitio} icono={icono} className="size-full" />}
      {children}
      {fotos.length > 1 && (
        <>
          <button type="button" className={cn(boton, 'left-2')} onClick={() => mover(-1)} aria-label={`Foto anterior de ${nombre}`}><ChevronLeft className="size-5" /></button>
          <button type="button" className={cn(boton, 'right-2')} onClick={() => mover(1)} aria-label={`Foto siguiente de ${nombre}`}><ChevronRight className="size-5" /></button>
          <span className="absolute inset-x-0 bottom-2 z-10 flex justify-center gap-1" aria-hidden="true">{fotos.map((f, k) => <span key={f} className={cn('size-1.5 rounded-full', k === i ? 'bg-white' : 'bg-white/50')} />)}</span>
        </>
      )}
    </div>
  )
}
