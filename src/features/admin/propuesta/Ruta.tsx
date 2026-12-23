import { Fragment } from 'react'
import { ArrowRight, Minus, Moon, Plus } from 'lucide-react'
import { Badge } from '@/design'
import { cn, formatDate } from '@/lib/utils'
import type { Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import { useEligiendo } from './contexto'
import { Marca } from './Elegir'
import { FotoSitio } from './Foto'
import { diferencia, euros, tramo } from './formato'
import { nombreCiudad, type Ciudades } from './ciudades'

const caja = (activa: boolean) => cn('relative block overflow-hidden rounded-2xl border-2 bg-card shadow-card transition-all duration-300 has-focus-visible:outline-2 has-focus-visible:outline-ring', activa ? 'border-primary shadow-raised' : 'border-transparent hover:-translate-y-0.5 hover:shadow-raised')

/** Las rutas comparadas: sus paradas en fotos, con las noches de cada una. */
export function Rutas({ p, ciudades }: { p: Propuesta; ciudades: Ciudades }) {
  const { m, marcar, cerrada, pais } = useEligiendo()
  const actual = m.ruta ?? p.rutas[0]?.id
  return (
    <fieldset disabled={cerrada} className="min-w-0 space-y-5">
      <legend className="sr-only">Ruta</legend>
      {p.rutas.map((r, i) => (
        <label key={r.id} className={cn(caja(actual === r.id), !cerrada && 'cursor-pointer')}>
          <input type="radio" name="ruta" checked={actual === r.id} onChange={() => marcar(() => ({ ruta: i ? r.id : null }))} className="sr-only" />
          <span className="flex h-36 gap-0.5 sm:h-44">
            {r.noches.slice(0, 7).map((x, k) => (
              <span key={k} className="relative min-w-0 flex-1 overflow-hidden">
                <FotoSitio sitio={{ busca: `${nombreCiudad(x.lugar)}, ${pais}`, cerca: ciudades.get(nombreCiudad(x.lugar)), radio: 80 }} className="size-full" />
                <span className="absolute inset-0 bg-linear-to-t from-black/75 via-black/5 to-black/20" />
                <span className="absolute inset-x-1 bottom-2 text-center text-white">
                  <span className="block truncate text-2xs font-semibold sm:text-xs">{nombreCiudad(x.lugar)}</span>
                  <span className="inline-flex items-center gap-0.5 text-2xs sm:text-xs"><Moon className="size-3" aria-hidden="true" />{x.noches}<span className="sr-only"> {x.noches === 1 ? 'noche' : 'noches'}</span></span>
                </span>
              </span>
            ))}
          </span>
          {i === 0 && <Badge tone="primary" solid className="absolute left-3 top-3">Recomendada</Badge>}
          <Marca activa={actual === r.id} className="absolute right-3 top-3" />
          <span className="block space-y-3 p-5">
            <span className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className="font-serif text-2xl font-medium leading-tight">{r.nombre}</span>
              <span className={cn('tabular-nums', r.coste === null ? 'text-sm text-muted-foreground' : 'font-serif text-xl font-medium')}>{r.coste === null ? 'Sin calcular' : euros(r.coste)}</span>
            </span>
            <span className="block text-[0.9375rem] text-muted-foreground">{r.resumen}</span>
            <span className="grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
              <span className="space-y-1.5">{r.a_favor.map((t, k) => <span key={k} className="flex gap-2"><Plus className="mt-0.5 size-4 shrink-0 text-success" aria-label="A favor:" />{t}</span>)}</span>
              <span className="space-y-1.5">{r.en_contra.map((t, k) => <span key={k} className="flex gap-2 text-muted-foreground"><Minus className="mt-0.5 size-4 shrink-0" aria-label="En contra:" />{t}</span>)}</span>
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}

const Hoja = ({ f }: { f: string }) => (
  <span className="w-14 shrink-0 overflow-hidden rounded-xl border border-border bg-background text-center shadow-card">
    <span className="block bg-primary py-0.5 text-2xs font-semibold uppercase tracking-wide text-primary-foreground">{formatDate(f, 'MMM').replace('.', '')}</span>
    <span className="block font-serif text-2xl font-medium leading-9">{formatDate(f, 'd')}</span>
    <span className="block pb-1 text-2xs text-muted-foreground">{formatDate(f, 'EEE').replace('.', '')}</span>
  </span>
)

/** Las fechas comparadas, con lo que cuesta el viaje entero en cada una. */
export function Fechas({ p }: { p: Propuesta }) {
  const { m, marcar, cerrada } = useEligiendo()
  const base = p.fechas[0], actual = m.fechas ?? base?.id
  const costes = p.fechas.map(f => f.coste).filter((c): c is number => c !== null), min = Math.min(...costes), max = Math.max(...costes)
  return (
    <fieldset disabled={cerrada} className="min-w-0 space-y-4">
      <legend className="sr-only">Fechas</legend>
      {p.fechas.map((f, i) => (
        <label key={f.id} className={cn(caja(actual === f.id), 'p-4 sm:p-5', !cerrada && 'cursor-pointer')}>
          <input type="radio" name="fechas" checked={actual === f.id} onChange={() => marcar(() => ({ fechas: i ? f.id : null }))} className="sr-only" aria-label={tramo(f.desde, f.hasta)} />
          <span className="flex items-center gap-2 pr-10">
            <Hoja f={f.desde} /><ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><Hoja f={f.hasta} />
            <span className="ml-2 min-w-0 flex-1 tabular-nums">
              <span className="block font-serif text-2xl font-medium">{f.coste === null ? 'Sin precio' : euros(f.coste)}</span>
              {i > 0 && f.coste !== null && base.coste !== null && f.coste !== base.coste && <span className={cn('block text-sm', f.coste < base.coste ? 'text-success' : 'text-muted-foreground')}>{diferencia(f.coste - base.coste)}</span>}
            </span>
          </span>
          <Marca activa={actual === f.id} className={cn('absolute right-3 top-3', actual !== f.id && 'border-border-strong bg-transparent')} />
          {f.coste !== null && costes.length > 1 && <span className="mt-4 block h-2 overflow-hidden rounded-full bg-secondary" aria-hidden="true"><span className={cn('block h-full rounded-full', f.coste === min ? 'bg-success' : 'bg-primary/60')} style={{ width: `${max === min ? 100 : 35 + 65 * (f.coste - min) / (max - min)}%` }} /></span>}
          <span className="mt-3 flex flex-wrap items-center gap-1.5">{i === 0 && <Badge tone="primary">Recomendadas</Badge>}{costes.length > 1 && f.coste === min && <Badge tone="success">Las más baratas</Badge>}</span>
          {f.nota && <span className="mt-2 block text-sm text-muted-foreground">{f.nota}</span>}
        </label>
      ))}
    </fieldset>
  )
}

/** El viaje en una línea: Hoi An → Hue → … */
export const Recorrido = ({ lugares }: { lugares: string[] }) => <>{lugares.map((l, i) => <Fragment key={i}>{i > 0 && <span className="mx-1.5 opacity-50">→</span>}{l}</Fragment>)}</>
