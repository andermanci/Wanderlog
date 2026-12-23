import type { ReactNode } from 'react'
import { Check, Minus, Plane, Plus, type LucideIcon } from 'lucide-react'
import { IconButton } from '@/design'
import { cn } from '@/lib/utils'

/** Grupo de opciones con su pregunta, enlazadas para lectores de pantalla. */
export function Grupo({ titulo, nota, children, className }: { titulo: ReactNode; nota?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <fieldset className={cn('min-w-0', className)}>
      <legend className="mb-2.5 text-[0.9375rem] font-medium">
        {titulo}
        {nota && <span className="ml-1.5 text-sm font-normal text-muted-foreground">{nota}</span>}
      </legend>
      {children}
    </fieldset>
  )
}

interface TarjetaProps {
  activa: boolean
  onClick: () => void
  icono: LucideIcon
  titulo: string
  nota?: string
  /** Icono arriba y texto debajo (rejillas) o en línea (listas). */
  apilada?: boolean
}

/** Opción grande para tocar. */
export function Tarjeta({ activa, onClick, icono: Icono, titulo, nota, apilada }: TarjetaProps) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      className={cn(
        'group relative w-full rounded-2xl border text-left transition-[transform,border-color,background-color,box-shadow] duration-200 active:scale-[0.97]',
        apilada ? 'flex flex-col gap-2.5 p-3.5' : 'flex items-center gap-3.5 p-3.5 pr-11',
        activa
          ? 'border-primary bg-primary-soft shadow-raised ring-1 ring-primary'
          : 'border-border bg-card shadow-card hover:-translate-y-0.5 hover:border-border-strong hover:shadow-raised',
      )}
    >
      <span className={cn(
        'grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-200',
        activa ? 'bg-primary text-primary-foreground' : 'bg-secondary text-foreground',
      )}>
        <Icono className="size-5.5" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-[0.9375rem] font-semibold leading-snug">{titulo}</span>
        {nota && <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{nota}</span>}
      </span>
      <span aria-hidden="true" className={cn(
        'absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground transition-[transform,opacity] duration-200',
        activa ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
      )}>
        <Check className="size-3.5" strokeWidth={3} />
      </span>
    </button>
  )
}

/** Opción pequeña, para listas cortas de palabras. */
export function Ficha({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-11 items-center rounded-full border px-4 text-[0.9375rem] font-medium transition-[background-color,border-color,transform] duration-150 active:scale-[0.96]',
        activa ? 'border-primary bg-primary text-primary-foreground' : 'border-border-strong bg-card hover:bg-secondary',
      )}
    >
      {children}
    </button>
  )
}

export function Contador({ etiqueta, nota, valor, min, max, onChange }: {
  etiqueta: string; nota?: string; valor: number; min: number; max: number; onChange: (n: number) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5" role="group" aria-label={etiqueta}>
      <div className="min-w-0">
        <p className="font-medium">{etiqueta}</p>
        {nota && <p className="text-sm text-muted-foreground">{nota}</p>}
      </div>
      <div className="flex items-center gap-1.5">
        <IconButton variant="outline" label={`Quitar: ${etiqueta}`} disabled={valor <= min} onClick={() => onChange(valor - 1)}><Minus /></IconButton>
        <output aria-live="polite" className="w-10 text-center font-serif text-2xl font-medium tabular-nums">{valor}</output>
        <IconButton variant="outline" label={`Añadir: ${etiqueta}`} disabled={valor >= max} onClick={() => onChange(valor + 1)}><Plus /></IconButton>
      </div>
    </div>
  )
}

/** Progreso como una ruta: la línea se va recorriendo y el avión marca dónde vas. */
export function Ruta({ actual, total }: { actual: number; total: number }) {
  const pct = ((actual - 1) / (total - 1)) * 100
  return (
    <div role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={actual} aria-label={`Paso ${actual} de ${total}`} className="relative mx-2.5 h-6">
      <span className="absolute inset-x-0 top-1/2 border-t-2 border-dotted border-border-strong" />
      <span className="absolute left-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-primary transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
      <span className="absolute top-1/2 grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-card text-primary transition-[left] duration-700 ease-out" style={{ left: `${pct}%` }}>
        <Plane className="size-4.5 rotate-45 fill-current" aria-hidden="true" />
      </span>
    </div>
  )
}

export interface DatosBillete { nombre: string; origen: string; destino: string; cuando: string; quienes: string }

const codigo = (s: string) => s.normalize('NFD').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase()

/** La tarjeta de embarque. `cortada`: el talón se separa al enviar. */
export function Billete({ nombre, origen, destino, cuando, quienes, cortada }: DatosBillete & { cortada?: boolean }) {
  const dato = (r: string, v: string) => (
    <div className="min-w-0">
      <dt className="text-2xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">{r}</dt>
      <dd className="break-words text-sm font-semibold leading-snug">{v}</dd>
    </div>
  )
  const mitad = 'bg-card border border-border shadow-raised transition-transform duration-700 ease-out'
  return (
    <div className={cn('flex', cortada && 'pr-4')} aria-label="Resumen de tu solicitud">
      <div className={cn(mitad, 'min-w-0 flex-1 rounded-2xl border-r-0 p-4')}>
        <div className="flex items-center gap-3">
          <p className="font-serif text-3xl font-medium tracking-tight" aria-hidden="true">{origen ? codigo(origen) : '· · ·'}</p>
          <span className="relative flex-1 border-t-2 border-dotted border-border-strong" aria-hidden="true">
            <Plane className="absolute left-1/2 top-0 size-5 -translate-x-1/2 -translate-y-[calc(50%+1px)] rotate-45 fill-primary text-primary" />
          </span>
          <p className="font-serif text-3xl font-medium tracking-tight text-primary" aria-hidden="true">{destino ? codigo(destino) : '¿?'}</p>
        </div>
        <dl className="mt-3.5 grid grid-cols-2 gap-x-3 gap-y-2.5">
          {dato('Pasajero', nombre || '—')}
          {dato('Destino', destino || 'Sorpresa')}
          {dato('Cuándo', cuando || '—')}
          {dato('Viajan', quienes)}
        </dl>
      </div>
      <div
        aria-hidden="true"
        className={cn(mitad, 'relative grid w-16 shrink-0 origin-bottom-left place-items-center rounded-2xl border-l-2 border-l-border-strong [border-left-style:dashed]', cortada && 'translate-x-1.5 translate-y-1 rotate-[4deg]')}
      >
        <div className="h-24 w-7" style={{ background: 'repeating-linear-gradient(to bottom, var(--foreground) 0 2px, transparent 2px 4px, var(--foreground) 4px 8px, transparent 8px 11px, var(--foreground) 11px 12px, transparent 12px 15px)' }} />
      </div>
    </div>
  )
}
