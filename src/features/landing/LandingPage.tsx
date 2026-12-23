import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, ChevronDown, CircleUserRound, X } from 'lucide-react'
import { Button } from '@/design'
import { MARCA } from '@/lib/marca'
import { cn } from '@/lib/utils'
import { Audioguia } from './Audioguia'
import { Contador } from '@/features/request/piezas'
import { destinoPorNombre } from '@/features/request/destinos'
import { SinEscena } from '@/features/request/escena/SinEscena'
import type { EstadoEscena } from '@/features/request/escena/tipos'
import { TARIFA, precioViaje } from '../../../supabase/functions/_shared/tarifa'
// Imágenes sacadas de la propia escena 3D y de la app con un viaje de ejemplo.
import globoFijo from '@/assets/portada/portada-globo.webp'
import islaDia from '@/assets/portada/portada-isla-dia.webp'
import islaNoche from '@/assets/portada/portada-isla-noche.webp'
import viajeJapon from '@/assets/portada/portada-viaje-japon.webp'
import viajeItalia from '@/assets/portada/portada-viaje-italia.webp'
import mercado from '@/assets/portada/portada-mercado.webp'
import appReservas from '@/assets/portada/portada-app-reservas.webp'
import appDia from '@/assets/portada/portada-app-dia.webp'
import appMapa from '@/assets/portada/portada-app-mapa.webp'
import fig1 from '@/assets/portada/portada-fig-1.webp'
import fig2 from '@/assets/portada/portada-fig-2.webp'
import fig3 from '@/assets/portada/portada-fig-3.webp'
import fig4 from '@/assets/portada/portada-fig-4.webp'
import fig5 from '@/assets/portada/portada-fig-5.webp'
import fig6 from '@/assets/portada/portada-fig-6.webp'

const Escena = lazy(() => import('@/features/request/escena/Escena'))

// Se empieza por Europa, y solo sitios con tierra alrededor: en medio del mar el globo queda oscuro.
const VUELTA = ['Roma', 'Islandia', 'Marrakech', 'Tailandia'].map(n => destinoPorNombre(n)).filter(d => d !== null)
const euros = (n: number) => `${n.toLocaleString('es-ES', { useGrouping: 'always' })} €`

const BASE: EstadoEscena = {
  vista: 'isla', encuadre: 'general', destino: null, origen: null, sorpresa: false, estacion: 'primavera',
  adultos: 2, menores: 2, alojamiento: null, ritmo: 0, intereses: [], noche: false, despegue: false,
}
// La isla se va llenando al bajar: es el viaje construyéndose.
const TRAMOS: EstadoEscena[] = [
  { ...BASE, vista: 'globo' },
  { ...BASE, encuadre: 'grupo' },
  { ...BASE, alojamiento: 'rural', ritmo: 2, intereses: ['montana', 'historia', 'playa', 'mercados', 'barco'] },
]
const PASOS = [
  ['Nos cuentas cómo viajas', 'Destino, fechas, presupuesto, ritmo y lo que no puede faltar. Son unos cuatro minutos, y si no sabes a dónde ir, también nos vale.'],
  ['Montamos el viaje a tu medida', 'Comparamos vuelos y alojamientos con tus fechas, y cuadramos cada día para que quepa en tu presupuesto y vaya a tu ritmo.'],
]

/** Hueco de la escena según la pantalla: el texto va a la izquierda (ancha) o debajo. */
function encuadrar() {
  const ancho = window.innerWidth, alto = window.innerHeight
  if (ancho >= 1024) return { ancho, alto, tapado: -520, bajo: 0, lejos: 1.25 }
  return { ancho, alto, tapado: 0, bajo: 300, lejos: ancho >= 640 ? 1.15 : alto < 740 ? 1.5 : 1.2 }
}

/** Dónde cae el globo, con las mismas cuentas que su cámara: la imagen fija ocupa su sitio mientras carga. */
function sitioDelGlobo({ ancho, alto, tapado, bajo, lejos }: ReturnType<typeof encuadrar>) {
  const dist = 3.35 * lejos * Math.max(1, (1.08 * alto) / (ancho - Math.abs(tapado)))
  const radio = alto / 2 / (Math.tan((16 * Math.PI) / 180) * Math.sqrt(dist * dist - 1))
  const lado = radio * 2 * 1.287
  return { width: lado, height: lado, left: (ancho - tapado - lado) / 2, top: (alto - bajo - lado) / 2 }
}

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
  const [abajo, setAbajo] = useState(false)
  const [turno, setTurno] = useState(0)
  const [sinEscena, setSinEscena] = useState(false)
  const [hueco, setHueco] = useState(encuadrar)
  const historia = useRef<HTMLDivElement>(null)
  const titular = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // En el móvil la barra del navegador cambia el alto al bajar: solo cuenta si cambia el ancho.
    const f = () => setHueco(h => window.innerWidth === h.ancho && window.innerWidth < 1024 ? h : encuadrar())
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  useEffect(() => {
    const antes = document.title
    document.title = `${MARCA} · Viajes a medida, día a día`
    return () => { document.title = antes }
  }, [])
  // El titular se apaga ANTES de que la escena pase de la noche al día: en blanco sobre el cielo no se leería.
  useEffect(() => {
    let cuadro = 0
    const mirar = () => {
      cuadro = 0
      const y = window.scrollY / window.innerHeight
      setTramo(y < 0.42 ? 0 : y < 1.3 ? 1 : 2)
      // Con fondo en cuanto la escena empieza a irse: si no, la tarjeta pasa por detrás del menú.
      setAbajo((historia.current?.getBoundingClientRect().bottom ?? Infinity) < window.innerHeight - 8)
      const luz = Math.min(1, Math.max(0, 1 - (y - 0.03) / 0.18)), t = titular.current
      if (t) { t.style.opacity = String(luz); t.style.visibility = luz ? 'visible' : 'hidden' }
    }
    const alBajar = () => { cuadro ||= requestAnimationFrame(mirar) }
    mirar()
    window.addEventListener('scroll', alBajar, { passive: true })
    return () => { window.removeEventListener('scroll', alBajar); cancelAnimationFrame(cuadro) }
  }, [])
  useEffect(() => {
    if (tramo !== 0 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setTurno(n => (n + 1) % VUELTA.length), 5500)
    return () => clearInterval(t)
  }, [tramo])

  const destino = VUELTA[turno]
  const escena = useMemo<EstadoEscena>(
    () => tramo === 0 ? { ...TRAMOS[0], lejos: hueco.lejos, destino: { lat: destino.lat, lng: destino.lng } } : TRAMOS[tramo],
    [tramo, destino, hueco.lejos],
  )

  return (
    <div className="bg-background">
      <header className={cn(
        'fixed inset-x-0 top-0 z-30 pt-safe transition-colors duration-500',
        abajo ? 'border-b border-border bg-background text-foreground' : tramo === 0 ? 'text-white' : 'text-[#2b1c14]',
      )}>
        <div className={cn('flex items-center justify-between gap-2 px-4 transition-[padding] sm:px-5 duration-500 md:px-10', abajo ? 'py-2' : 'py-3 md:py-5')}>
          <a href="#inicio" className="inline-flex h-11 items-center font-serif text-xl font-medium tracking-tight sm:text-2xl md:text-3xl">{MARCA}</a>
          <nav aria-label="Principal" className="flex items-center gap-1 text-sm font-medium">
            <a href="#audioguias" className="hidden h-11 items-center px-3 underline-offset-4 hover:underline md:inline-flex">Audioguías</a>
            <a href="#precio" className="hidden h-11 items-center px-3 underline-offset-4 hover:underline sm:inline-flex">Precio</a>
            <a href="#preguntas" className="hidden h-11 items-center px-3 underline-offset-4 hover:underline sm:inline-flex">Preguntas</a>
            <Link to="/login" className="ml-1 inline-flex h-11 items-center gap-2 rounded-full border border-current px-3.5 transition-colors hover:bg-current/10 md:px-5">
              <CircleUserRound className="size-4.5" aria-hidden="true" />Entrar
            </Link>
            {tramo > 0 && (
              <Button asChild variant="primary" className="ml-1 h-11 animate-rise px-3.5 md:px-5">
                <Link to="/solicitar" aria-label="Pedir mi viaje"><span>Pedir <span className="max-sm:hidden">mi </span>viaje</span></Link>
              </Button>
            )}
          </nav>
        </div>
      </header>

      <main>
        <div ref={historia} id="inicio" className="relative">
          <div className={cn('sticky top-0 h-dvh overflow-hidden', tramo === 0 || !sinEscena ? 'bg-[#0b1024]' : 'bg-linear-to-b from-[#8cc7e8] to-[#fde8e4]')}>
            {(tramo === 0 || !sinEscena) && (
              <img src={globoFijo} alt="" style={sitioDelGlobo(hueco)} className="absolute max-w-none mask-[radial-gradient(closest-side,black_88%,transparent)]" />
            )}
            {sinEscena
              ? tramo > 0 && <img src={islaDia} alt="" className="absolute inset-x-0 top-20 mx-auto w-[46rem] max-w-full lg:inset-x-auto lg:right-0 lg:top-1/2 lg:w-[58%] lg:-translate-y-1/2" />
              : (
                <SinEscena alFallar={() => setSinEscena(true)}>
                  <Suspense fallback={null}>
                    <Escena estado={escena} etiqueta={destino.nombre} tapado={hueco.tapado} bajo={hueco.bajo} alFallar={() => setSinEscena(true)} />
                  </Suspense>
                </SinEscena>
              )}
            <div className={cn(
              'pointer-events-none absolute inset-0 bg-linear-to-t from-[#0b1024] from-30% via-[#0b1024]/50 via-50% to-transparent to-70% transition-opacity duration-500 lg:hidden',
              tramo === 0 ? 'opacity-100' : 'opacity-0',
            )} />
          </div>

          <div className="pointer-events-none relative z-10 -mt-[100dvh]">
            <section className="flex min-h-dvh flex-col justify-end px-5 pb-12 pt-24 text-white md:px-10 lg:justify-center lg:pb-0">
              <div ref={titular} className="max-w-xl">
                <h1 className="font-serif text-[2.75rem] font-medium leading-[1.02] tracking-tight md:text-7xl lg:max-w-md">Tú viajas. Nosotros lo preparamos.</h1>
                <p className="mt-4 max-w-lg text-lg leading-relaxed text-white/85 md:mt-5 lg:max-w-md">
                  Vuelos y hoteles comparados, un plan día a día en tu móvil y todos los enlaces listos para reservar.
                </p>
                <div className="pointer-events-auto mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
                  <Pedir />
                  <span className="text-sm text-white/75">Desde {euros(TARIFA.minimo)}. Pedirlo no te compromete.</span>
                </div>
              </div>
            </section>

            {/* La tarjeta se queda quieta y cambia de texto: así no cruza por encima de la isla ni del menú. */}
            <section aria-label="Cómo funciona" className="h-[160dvh]">
              <div className="sticky top-0 flex h-dvh items-end px-4 pb-8 md:px-10 lg:items-center lg:pb-0">
                <div className="pointer-events-auto grid w-full max-w-md rounded-3xl bg-background p-6 shadow-float md:p-9">
                  {PASOS.map(([titulo, texto], i) => (
                    <div key={titulo} className={cn('col-start-1 row-start-1 transition-[opacity,translate] duration-500', Math.max(1, tramo) === i + 1 ? 'opacity-100 delay-200' : cn('opacity-0', i ? 'translate-y-3' : '-translate-y-3'))}>
                      <h2 className="font-serif text-3xl font-medium leading-[1.08] tracking-tight md:text-4xl">{titulo}</h2>
                      <p className="mt-3 text-base leading-relaxed text-muted-foreground md:text-lg">{texto}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </div>

        <div className="relative z-10 bg-background">
          <EnElMovil />
          <Audioguia />
          <Viajes />
          <Precio />
          <Preguntas />
          <section className="overflow-hidden bg-linear-to-b from-[#1b1c46] to-[#7a4660] text-white">
            <div className="mx-auto grid max-w-6xl items-center px-5 pt-20 md:px-10 lg:grid-cols-[2fr_3fr] lg:py-16">
              <div className="relative z-10">
                <h2 className="font-serif text-5xl font-medium leading-[1.02] tracking-tight md:text-6xl">¿A dónde te llevamos?</h2>
                <p className="mt-4 max-w-sm text-lg leading-relaxed text-white/85">Cuéntanoslo en cuatro minutos. Te confirmamos el precio antes de empezar.</p>
                <Pedir className="mt-7" />
              </div>
              <img src={islaNoche} alt="" loading="lazy" width={1300} height={850} className="-mx-[12%] w-[124%] max-w-none lg:mx-0 lg:w-[118%]" />
            </div>
          </section>
        </div>
      </main>

      <footer className="relative z-10 bg-background pb-safe">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-6 text-sm text-muted-foreground md:px-10">
          <span className="font-serif text-lg text-foreground">{MARCA}</span>
          <div className="-mx-3 flex flex-wrap">
            <Link to="/login" className="inline-flex h-11 items-center px-3 hover:text-foreground">Entrar</Link>
            <Link to="/privacidad" className="inline-flex h-11 items-center px-3 hover:text-foreground">Privacidad</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

const PANTALLAS = [
  { corto: 'Reservas', titulo: 'Las reservas, listas para pulsar', texto: 'Vuelos y alojamiento ya comparados, en el orden en que conviene reservar. Abres el enlace y pagas tú, a tu nombre.', img: appReservas, alt: 'Lista de reservas del viaje, con precio y enlace en cada una' },
  { corto: 'Cada día', titulo: 'Cada día, pensado', texto: 'A qué hora, cómo ir de un sitio a otro y dónde comer cerca, al ritmo que nos digas.', img: appDia, alt: 'Plan de un día en Lisboa, con horas, sitios y minutos a pie entre ellos' },
  { corto: 'El mapa', titulo: 'El mapa de lo que toca hoy', texto: 'Las paradas en orden, con su hora. Y si descargas el viaje antes de salir, consultas el plan sin conexión.', img: appMapa, alt: 'Mapa de Lisboa con las paradas del día marcadas' },
]

function EnElMovil() {
  const [n, setN] = useState(0)
  return (
    <section className="bg-linear-to-b from-[#fde8e4] to-background to-60% dark:from-background">
      <div className="mx-auto grid max-w-6xl items-center gap-x-20 gap-y-8 px-5 py-16 md:px-10 md:py-24 lg:grid-cols-[1fr_auto]">
        <div>
          <h2 className="title-hero max-w-lg">Todo el viaje, en tu móvil</h2>
          <p className="mt-4 max-w-lg text-lg leading-relaxed text-muted-foreground">Lo revisa una persona antes de llegarte, y lo compartes con quien viaje contigo.</p>
          <div role="group" aria-label="Pantallas de la app" className="mt-7 flex gap-2 lg:-mx-5 lg:flex-col lg:gap-1">
            {PANTALLAS.map((p, i) => (
              <button
                key={p.corto} type="button" aria-pressed={n === i} onClick={() => setN(i)}
                className={cn(
                  'min-h-11 flex-1 rounded-full px-3 text-sm font-medium transition-colors lg:rounded-2xl lg:px-5 lg:py-4 lg:text-left',
                  n === i ? 'bg-foreground text-background lg:bg-card lg:text-foreground lg:shadow-raised' : 'bg-card text-foreground lg:bg-transparent lg:hover:bg-card/60',
                )}
              >
                <span className="lg:hidden">{p.corto}</span>
                <span className="hidden font-serif text-2xl font-medium tracking-tight lg:block">{p.titulo}</span>
                <span className="mt-1 hidden text-base font-normal leading-relaxed text-muted-foreground lg:block">{p.texto}</span>
              </button>
            ))}
          </div>
          <p aria-live="polite" className="mt-4 min-h-20 leading-relaxed text-muted-foreground lg:hidden">{PANTALLAS[n].texto}</p>
        </div>
        <figure className="mx-auto w-[18.5rem] lg:w-80">
          <div className="rounded-[2.75rem] bg-[#21160f] p-2.5 shadow-float ring-1 ring-white/10">
            <div className="grid overflow-hidden rounded-[2.2rem] bg-[#fbf8f3]">
              {PANTALLAS.map((p, i) => (
                <img key={p.corto} src={p.img} alt={n === i ? p.alt : ''} aria-hidden={n !== i} width={640} height={1182} loading="lazy"
                  className={cn('col-start-1 row-start-1 h-auto w-full transition-opacity duration-300', n === i ? 'opacity-100' : 'opacity-0')} />
              ))}
            </div>
          </div>
          <figcaption className="mt-4 text-center text-sm text-muted-foreground">La app de verdad, con un viaje y unos precios de ejemplo.</figcaption>
        </figure>
      </div>
    </section>
  )
}

// Viajes reales, contados con lo que hay en su plan: días y ciudades, en orden.
const VIAJES = [
  { nombre: 'Japón', dias: 20, img: viajeJapon, fondo: 'from-[#f3b98a] to-[#fde8e4]', ruta: ['Tokio', 'Hakone', 'Takayama', 'Shirakawa-go', 'Kanazawa', 'Kioto', 'Nara', 'Hiroshima', 'Miyajima', 'Osaka', 'Kobe'] },
  { nombre: 'Italia', dias: 16, img: viajeItalia, fondo: 'from-[#8cc7e8] to-[#fff0d2]', ruta: ['Niza', 'Mónaco', 'Lago de Como', 'Verona', 'Venecia', 'Bolonia', 'Florencia', 'Roma', 'Pisa', 'Cinque Terre'] },
]

function Viajes() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 md:px-10 md:py-24">
      <h2 className="title-hero">Viajes que ya hemos preparado</h2>
      <p className="mt-4 max-w-lg text-lg leading-relaxed text-muted-foreground">Dos de los nuestros, etapa a etapa. El tuyo saldrá de lo que nos cuentes.</p>
      <div className="mt-9 grid gap-5 md:grid-cols-2 md:gap-6">
        {VIAJES.map(v => (
          <article key={v.nombre} className={cn('flex flex-col overflow-hidden rounded-3xl bg-linear-to-b text-[#2b1c14]', v.fondo)}>
            <img src={v.img} alt="" loading="lazy" width={860} height={670} className="mx-auto w-full max-w-md px-4 pt-2" />
            <div className="px-6 pb-7 md:px-8 md:pb-9">
              <h3 className="font-serif text-4xl font-medium tracking-tight">{v.nombre}<span className="ml-3 font-sans text-base font-medium tracking-normal">{v.dias} días</span></h3>
              <ol aria-label={`Etapas del viaje a ${v.nombre}`} className="mt-3 flex flex-wrap gap-y-1 leading-relaxed">
                {v.ruta.map((c, i) => <li key={c}>{c}{i < v.ruta.length - 1 && <span aria-hidden="true" className="mx-2 text-[#b8431c]">→</span>}</li>)}
              </ol>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

const FIGURAS = [fig1, fig2, fig5, fig6, fig3, fig4]

function Precio() {
  const [dias, setDias] = useState(7)
  const [personas, setPersonas] = useState(4)
  return (
    <section id="precio" className="scroll-mt-14 bg-sunken">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 md:px-10 md:py-24 lg:grid-cols-2 lg:gap-20">
        <div>
          <h2 className="title-hero">Un precio que sabes antes de empezar</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            {euros(TARIFA.porDia)} por día de viaje, para todo el grupo, con un mínimo de {euros(TARIFA.minimo)}. A partir de {TARIFA.personas + 1} personas, {euros(TARIFA.personaExtra)} más al día por cada una.
          </p>
          <ul className="mt-7 space-y-3 leading-relaxed">
            <li className="flex gap-3"><Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />Primero te confirmamos el precio. Solo empezamos si te encaja.</li>
            <li className="flex gap-3"><Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />Incluye las audioguías de las visitas principales.</li>
            <li className="flex gap-3"><Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />Lo tenemos en cuenta dentro del presupuesto que nos digas.</li>
            <li className="flex gap-3"><X aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground" />No incluye los vuelos, el alojamiento ni las entradas: los pagas tú a cada empresa.</li>
          </ul>
        </div>
        <div className="overflow-hidden rounded-3xl border border-border bg-card">
          {/* El grupo, tal como sale en la isla. */}
          <div aria-hidden="true" className="relative flex h-40 items-end justify-center overflow-hidden bg-linear-to-b from-[#8cc7e8] to-[#fde8e4] px-4 pb-5 md:h-44">
            <span className="absolute -inset-x-[15%] top-[68%] h-60 rounded-[50%] bg-[#8fbf62]" />
            {Array.from({ length: personas }, (_, i) => (
              <img key={i} src={FIGURAS[i % FIGURAS.length]} alt="" className={cn('relative min-w-0 shrink animate-rise object-contain object-bottom', i % 6 === 2 || i % 6 === 3 ? 'h-20 md:h-22' : 'h-26 md:h-29')} />
            ))}
          </div>
          <div className="p-6 md:p-8">
            <label htmlFor="dias" className="flex items-baseline justify-between gap-4">
              <span className="font-medium">Días de viaje</span>
              <span className="font-serif text-2xl font-medium tabular-nums">{dias}</span>
            </label>
            <input id="dias" type="range" min={2} max={30} value={dias} onChange={e => setDias(Number(e.target.value))} className="mt-1 h-11 w-full accent-primary" />
            <Contador etiqueta="Personas" valor={personas} min={1} max={12} onChange={setPersonas} />
            <div className="mt-3 border-t border-border pt-5" aria-live="polite">
              <p className="text-sm text-muted-foreground">Preparar tu viaje</p>
              <p className="font-serif text-6xl font-medium tabular-nums tracking-tight">{euros(precioViaje(dias, personas))}</p>
            </div>
            <Pedir className="mt-5 w-full" />
          </div>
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
    <section id="preguntas" className="mx-auto grid max-w-6xl scroll-mt-14 gap-x-20 gap-y-8 px-5 py-16 md:px-10 md:py-24 lg:grid-cols-[1fr_2fr]">
      <div className="flex items-end justify-between gap-4 lg:block">
        <h2 className="title-hero">Antes de que preguntes</h2>
        <img src={mercado} alt="" loading="lazy" width={400} height={400} className="size-28 shrink-0 lg:mt-8 lg:size-56" />
      </div>
      <div>
      <div className="divide-y divide-border border-y border-border">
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
      </div>
    </section>
  )
}
