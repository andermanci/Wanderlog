import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BedDouble, Check, ChevronDown, Footprints, Landmark, UtensilsCrossed, X } from 'lucide-react'
import { Button } from '@/design'
import { FALLBACK_COVERS } from '@/lib/coverFallbacks'
import { MARCA } from '@/lib/marca'
import { cn } from '@/lib/utils'
import { Contador } from '@/features/request/piezas'
import { destinoPorNombre } from '@/features/request/destinos'
import { SinEscena } from '@/features/request/escena/SinEscena'
import type { EstadoEscena } from '@/features/request/escena/tipos'
import { TARIFA, precioViaje } from '../../../supabase/functions/_shared/tarifa'

const Escena = lazy(() => import('@/features/request/escena/Escena'))

const VUELTA = ['Japón', 'Roma', 'Islandia', 'Bali'].map(n => destinoPorNombre(n)).filter(d => d !== null)
const euros = (n: number) => `${n.toLocaleString('es-ES', { useGrouping: 'always' })} €`

const BASE: EstadoEscena = {
  vista: 'isla', encuadre: 'general', destino: null, origen: null, sorpresa: false, estacion: 'primavera',
  adultos: 2, menores: 2, alojamiento: null, ritmo: 0, intereses: [], noche: false, despegue: false,
}
const COMPLETA = { ...BASE, alojamiento: 'rural', ritmo: 2, intereses: ['montana', 'historia', 'playa', 'mercados', 'barco'] }
// La isla se va llenando al bajar: es el viaje construyéndose.
const TRAMOS: EstadoEscena[] = [
  { ...BASE, vista: 'globo' },
  { ...BASE, encuadre: 'grupo' },
  COMPLETA,
  { ...COMPLETA, encuadre: 'mesa', noche: true },
]

function Pedir({ children = 'Pedir mi viaje', className }: { children?: ReactNode; className?: string }) {
  return (
    <Button asChild variant="primary" size="lg" className={cn('h-14 px-8', className)}>
      <Link to="/solicitar">{children}<ArrowRight aria-hidden="true" /></Link>
    </Button>
  )
}

/** La portada pública: qué hacemos, cuánto cuesta y cómo pedirlo. */
export function LandingPage() {
  const [tramo, setTramo] = useState(0)
  const [turno, setTurno] = useState(0)
  const [sinEscena, setSinEscena] = useState(false)
  const [ancha, setAncha] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  const historia = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)'), f = () => setAncha(mq.matches)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])
  useEffect(() => {
    const antes = document.title
    document.title = `${MARCA} · Viajes a medida, día a día`
    return () => { document.title = antes }
  }, [])
  // La escena sigue al apartado que cruza el centro de la pantalla.
  useEffect(() => {
    const io = new IntersectionObserver(es => {
      for (const e of es) if (e.isIntersecting) setTramo(Number((e.target as HTMLElement).dataset.tramo))
    }, { rootMargin: '-50% 0px -50% 0px' })
    historia.current?.querySelectorAll('[data-tramo]').forEach(x => io.observe(x))
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (tramo !== 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setTurno(n => (n + 1) % VUELTA.length), 5500)
    return () => clearInterval(t)
  }, [tramo])

  const destino = VUELTA[turno]
  const escena = useMemo<EstadoEscena>(
    () => tramo === 0 ? { ...TRAMOS[0], destino: { lat: destino.lat, lng: destino.lng } } : TRAMOS[tramo],
    [tramo, destino],
  )
  const oscuro = tramo === 0 || tramo === 3 || sinEscena

  return (
    <div className="bg-background">
      <div ref={historia} className="relative">
        <div className="sticky top-0 h-dvh overflow-hidden bg-[#0b1024]">
          {sinEscena
            ? <><img src={FALLBACK_COVERS[tramo % FALLBACK_COVERS.length]} alt="" className="absolute inset-0 size-full object-cover" /><div className="photo-scrim absolute inset-0" /></>
            : (
              <SinEscena alFallar={() => setSinEscena(true)}>
                <Suspense fallback={null}>
                  <Escena estado={escena} etiqueta={destino.nombre} tapado={ancha ? -520 : 0} bajo={ancha ? 0 : 300} alFallar={() => setSinEscena(true)} />
                </Suspense>
              </SinEscena>
            )}
          <div className={cn(
            'pointer-events-none absolute inset-0 bg-linear-to-t from-[#0b1024] via-[#0b1024]/45 to-transparent transition-opacity duration-700 lg:bg-linear-to-r lg:from-[#0b1024]/80 lg:via-transparent',
            tramo === 0 ? 'opacity-100' : 'opacity-0',
          )} />
          <header className={cn('absolute inset-x-0 top-0 z-20 pt-safe transition-colors duration-700', oscuro ? 'text-white' : 'text-[#2b1c14]')}>
            <div className="flex items-center justify-between px-5 py-4 md:px-10 md:py-7">
              <span className="font-serif text-2xl font-medium tracking-tight md:text-3xl">{MARCA}</span>
              <nav aria-label="Principal" className="flex items-center gap-1 text-sm font-medium">
                <a href="#precio" className="hidden h-11 items-center px-3 underline-offset-4 hover:underline sm:inline-flex">Precio</a>
                <a href="#preguntas" className="hidden h-11 items-center px-3 underline-offset-4 hover:underline sm:inline-flex">Preguntas</a>
                <Link to="/login" className="inline-flex h-11 items-center px-3 underline-offset-4 hover:underline">Entrar</Link>
              </nav>
            </div>
          </header>
        </div>

        <main className="pointer-events-none relative z-10 -mt-[100dvh]">
          <section data-tramo="0" className="flex min-h-dvh flex-col justify-end px-5 pb-12 text-white md:px-10 lg:justify-center lg:pb-0">
            <div className="max-w-xl animate-rise">
              <h1 className="font-serif text-5xl font-medium leading-[1.02] tracking-tight md:text-7xl lg:max-w-md">Tú viajas. Nosotros lo preparamos.</h1>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/85 lg:max-w-md">
                Cuéntanos cómo te gusta viajar y recibe tu viaje entero: vuelos y hoteles comparados, y un plan día a día en el móvil.
              </p>
              <div className="pointer-events-auto mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
                <Pedir />
                <span className="text-sm text-white/75">Desde {euros(TARIFA.minimo)}. Pedirlo no te compromete.</span>
              </div>
            </div>
          </section>

          <Tramo n={1} titulo="Nos cuentas quiénes sois">
            Destino, fechas, presupuesto, ritmo y lo que no puede faltar. Son unos cuatro minutos, y si no sabes a dónde ir, también nos vale.
          </Tramo>
          <Tramo n={2} titulo="Montamos el viaje a vuestra medida">
            Comparamos vuelos y alojamientos con vuestras fechas, y cuadramos cada día para que quepa en el presupuesto y a vuestro ritmo.
          </Tramo>
          <Tramo n={3} titulo="Os lo lleváis en el bolsillo">
            El plan, el mapa, los trayectos y las reservas, en el móvil. Lo descargas antes de salir y funciona sin conexión.
          </Tramo>
        </main>
      </div>

      <div className="relative z-10 bg-background">
        <Recibes />
        <Precio />
        <Preguntas />
        <section className="px-5 pb-20 md:px-10 md:pb-28">
          <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl text-white">
            <img src={FALLBACK_COVERS[1]} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
            <div className="photo-scrim absolute inset-0" />
            <div className="relative px-6 pb-10 pt-52 md:px-14 md:pb-14 md:pt-72">
              <h2 className="max-w-xl font-serif text-4xl font-medium leading-[1.05] tracking-tight md:text-6xl">¿A dónde te llevamos?</h2>
              <Pedir className="mt-7">Empezar</Pedir>
            </div>
          </div>
        </section>
        <footer className="border-t border-border pb-safe">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-6 text-sm text-muted-foreground md:px-10">
            <span className="font-serif text-lg text-foreground">{MARCA}</span>
            <div className="-mx-3 flex flex-wrap">
              <Link to="/login" className="inline-flex h-11 items-center px-3 hover:text-foreground">Entrar</Link>
              <Link to="/privacidad" className="inline-flex h-11 items-center px-3 hover:text-foreground">Privacidad</Link>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}

function Tramo({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <section data-tramo={n} className="flex min-h-dvh items-end px-4 pb-8 md:px-10 lg:items-center lg:pb-0">
      <div className="pointer-events-auto w-full max-w-md rounded-3xl bg-background p-6 shadow-float md:p-9">
        <h2 className="font-serif text-3xl font-medium leading-[1.08] tracking-tight md:text-4xl">{titulo}</h2>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground md:text-lg">{children}</p>
      </div>
    </section>
  )
}

// Un día de muestra. Sin precios ni horarios de sitios: es un ejemplo y se dice.
const EJEMPLO = [
  { hora: '09:30', icono: Landmark, tono: 'attraction', titulo: 'Castillo de San Jorge', nota: 'A primera hora, antes de las colas' },
  { hora: '11:30', icono: Footprints, tono: 'activity', titulo: 'Bajar por Alfama', nota: 'Paseo cuesta abajo, sin prisa' },
  { hora: '13:30', icono: UtensilsCrossed, tono: 'restaurant', titulo: 'Comer cerca del río', nota: 'Tres sitios para elegir en Ideas' },
  { hora: '17:00', icono: BedDouble, tono: 'hotel', titulo: 'Descanso en el apartamento', nota: 'Un rato libre para cada uno' },
]

function Recibes() {
  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:px-10 md:py-28 lg:grid-cols-2 lg:gap-20">
      <div>
        <h2 className="title-hero">Un plan que puedes seguir, no un PDF que se pierde</h2>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">Cada viaje lo revisa una persona antes de llegarte.</p>
        <ul className="mt-7 space-y-4">
          {[
            'Vuelos y alojamiento comparados, y una lista con todos los enlaces para reservar.',
            'Cada día ordenado, con horarios, mapa y cómo ir de un sitio a otro.',
            'Restaurantes propuestos cerca de donde vais a estar.',
            'Las cuentas claras: qué cuesta cada parte y cuánto queda.',
            'Se comparte con todo el grupo, cada uno en su móvil.',
          ].map(t => (
            <li key={t} className="flex gap-3 leading-relaxed"><Check aria-hidden="true" className="mt-1 size-4.5 shrink-0 text-primary" />{t}</li>
          ))}
        </ul>
      </div>
      <figure className="mx-auto w-full max-w-sm">
        <div className="rounded-[2.5rem] border border-border bg-card p-5 pt-7 shadow-float">
          <p className="text-sm text-muted-foreground">Lisboa, en familia</p>
          <p className="title-page mt-0.5">Día 2</p>
          <ol className="relative mt-5 space-y-5 before:absolute before:bottom-6 before:left-[1.1875rem] before:top-6 before:w-px before:bg-border">
            {EJEMPLO.map(({ hora, icono: Icono, tono, titulo, nota }) => (
              <li key={hora} data-tone={tono} className="relative flex gap-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-card"><span className="grid size-10 place-items-center rounded-full bg-tone-soft text-tone"><Icono className="size-4.5" aria-hidden="true" /></span></span>
                <div className="min-w-0">
                  <p className="text-xs tabular-nums text-muted-foreground">{hora}</p>
                  <p className="title-card">{titulo}</p>
                  <p className="text-sm text-muted-foreground">{nota}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <figcaption className="mt-4 text-center text-sm text-muted-foreground">Un día de ejemplo.</figcaption>
      </figure>
    </section>
  )
}

function Precio() {
  const [dias, setDias] = useState(7)
  const [personas, setPersonas] = useState(4)
  return (
    <section id="precio" className="scroll-mt-6 bg-sunken">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:px-10 md:py-28 lg:grid-cols-2 lg:gap-20">
        <div>
          <h2 className="title-hero">Un precio que sabes antes de empezar</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            {euros(TARIFA.porDia)} por día de viaje, para todo el grupo, con un mínimo de {euros(TARIFA.minimo)}. A partir de {TARIFA.personas + 1} personas, {euros(TARIFA.personaExtra)} más al día por cada una.
          </p>
          <ul className="mt-7 space-y-3 text-[0.9375rem] leading-relaxed">
            <li className="flex gap-3"><Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />Primero te confirmamos precio y plazo. Solo empezamos si te encaja.</li>
            <li className="flex gap-3"><Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />Lo tenemos en cuenta dentro del presupuesto que nos digas.</li>
            <li className="flex gap-3"><X aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground" />No incluye los vuelos, el alojamiento ni las entradas: los pagas tú a cada empresa.</li>
          </ul>
        </div>
        <div className="rounded-3xl border border-border bg-card p-6 md:p-9">
          <label htmlFor="dias" className="flex items-baseline justify-between gap-4">
            <span className="title-card">Días de viaje</span>
            <span className="font-serif text-3xl tabular-nums">{dias}</span>
          </label>
          <input id="dias" type="range" min={2} max={30} value={dias} onChange={e => setDias(Number(e.target.value))} className="mt-3 h-11 w-full accent-primary" />
          <div className="mt-3"><Contador etiqueta="Personas" valor={personas} min={1} max={12} onChange={setPersonas} /></div>
          <div className="mt-6 border-t border-border pt-6" aria-live="polite">
            <p className="text-sm text-muted-foreground">Preparar tu viaje</p>
            <p className="font-serif text-6xl font-medium tabular-nums tracking-tight">{euros(precioViaje(dias, personas))}</p>
          </div>
          <Pedir className="mt-6 w-full" />
        </div>
      </div>
    </section>
  )
}

const FAQ: [string, string][] = [
  ['¿Reserváis vosotros?', 'No. Te damos cada reserva elegida, con su enlace directo y en el orden en que conviene hacerlas. Tú reservas y pagas a la aerolínea o al hotel, a tu nombre, y así cualquier cambio lo tratas con ellos directamente.'],
  ['¿Los precios de vuelos y hoteles son fijos?', 'No. Son los del día en que los buscamos, con la fecha apuntada, y pueden cambiar hasta que reserves. Por eso te decimos qué conviene reservar primero.'],
  ['¿Y si no sé a dónde ir?', 'Dínoslo en el formulario. Con tus fechas, tu presupuesto y lo que te gusta, te proponemos destinos.'],
  ['¿Usáis inteligencia artificial?', 'Sí, para buscar, comparar y ordenar el plan. Después lo revisa una persona. No le damos tu nombre, tu correo ni tu teléfono.'],
  ['¿Tengo que instalar algo?', 'No. Se abre con un enlace en el navegador del móvil. Si quieres, puedes instalarlo como una aplicación.'],
]

function Preguntas() {
  return (
    <section id="preguntas" className="mx-auto max-w-3xl scroll-mt-6 px-5 py-20 md:px-10 md:py-28">
      <h2 className="title-hero">Antes de que preguntes</h2>
      <div className="mt-8 divide-y divide-border border-y border-border">
        {FAQ.map(([p, r]) => (
          <details key={p} className="group">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 text-lg font-medium [&::-webkit-details-marker]:hidden">
              {p}<ChevronDown aria-hidden="true" className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
            </summary>
            <p className="pb-6 leading-relaxed text-muted-foreground">{r}</p>
          </details>
        ))}
      </div>
      <p className="mt-6 text-sm leading-relaxed text-muted-foreground">¿Ya tienes el viaje pensado? <Link to="/login" className="font-medium text-accent-foreground underline-offset-4 hover:underline">Usa la app por tu cuenta</Link></p>
    </section>
  )
}
