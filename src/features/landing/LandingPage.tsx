import { Suspense, lazy, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, ChevronDown, CircleUserRound, X } from 'lucide-react'
import { Button } from '@/design'
import { MARCA } from '@/lib/marca'
import { useColorBarra } from '@/lib/colorBarra'
import { cn } from '@/lib/utils'
import { useSiempreClaro } from '@/store/a11yStore'
import { AppEnVideo } from './AppEnVideo'
import { Audioguia } from './Audioguia'
import { Contador } from '@/features/request/piezas'
import { destinoPorNombre } from '@/features/request/destinos'
import { SinEscena } from '@/features/request/escena/SinEscena'
import { ESPACIO, colorArriba, type EstadoEscena } from '@/features/request/escena/tipos'
import { PUBLICADAS } from '@/lib/condiciones'
import { useTarifa } from '@/lib/queries/tarifa'
import { precioViaje, RONDAS } from '../../../supabase/functions/_shared/tarifa'
// Imágenes sacadas de la propia escena 3D y de la app con un viaje de ejemplo.
import globoFijo from '@/assets/portada/portada-globo.webp'
import islaDia from '@/assets/portada/portada-isla-dia.webp'
import islaNoche from '@/assets/portada/portada-isla-noche.webp'
import viajeJapon from '@/assets/portada/portada-viaje-japon.webp'
import viajeBali from '@/assets/portada/portada-viaje-bali.webp'
import viajeLondres from '@/assets/portada/portada-viaje-londres.webp'
import mercado from '@/assets/portada/portada-mercado.webp'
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
  const ancho = window.innerWidth, visible = window.innerHeight
  // La escena mide lo que la pantalla SIN la barra del navegador (lvh), para que no cambie cuando la barra se esconde.
  const regla = document.body.appendChild(document.createElement('div'))
  regla.style.cssText = 'position:absolute;visibility:hidden;height:100lvh'
  const alto = regla.offsetHeight || visible
  regla.remove()
  if (ancho >= 1024) return { ancho, alto, tapado: -520, bajo: 0, lejos: 1.25 }
  return { ancho, alto, tapado: 0, bajo: 300 + Math.max(0, alto - visible), lejos: ancho >= 640 ? 1.15 : visible < 740 ? 1.5 : 1.2 }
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
  const { data: tarifa } = useTarifa()
  useSiempreClaro()
  const [tramo, setTramo] = useState(0)
  const [abajo, setAbajo] = useState(false)
  const [turno, setTurno] = useState(0)
  const [sinEscena, setSinEscena] = useState(false)
  const [hueco, setHueco] = useState(encuadrar)
  const historia = useRef<HTMLDivElement>(null)
  const titular = useRef<HTMLDivElement>(null)
  const portada = useRef<HTMLElement>(null)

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
      // Contra el alto de la portada, no el de la ventana: ese cambia con la barra del navegador.
      const y = window.scrollY / (portada.current?.offsetHeight || window.innerHeight)
      // En el móvil no hay parada intermedia: la isla aparece ya con el viaje montado.
      setTramo(window.innerWidth < 1024 ? (y < 0.3 ? 0 : 2) : y < 0.42 ? 0 : y < 1.3 ? 1 : 2)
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
  useColorBarra(abajo ? null : colorArriba(escena), tramo === 0)

  return (
    <div className="bg-background" style={tramo === 0 ? { backgroundColor: ESPACIO } : undefined}>
      {/* En el móvil lleva el color del cielo: Safari tiñe su barra con el de lo que haya pegado arriba. */}
      <header style={!abajo && tramo > 0 && hueco.ancho < 1024 ? { backgroundColor: colorArriba(escena) } : undefined} className={cn(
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
          <div className={cn('sticky top-0 h-lvh overflow-hidden', tramo > 0 && sinEscena && 'bg-linear-to-b to-[#fde8e4]')} style={{ backgroundColor: colorArriba(escena), '--tw-gradient-from': colorArriba(escena) } as CSSProperties}>
            {(tramo === 0 || !sinEscena) && (
              <img src={globoFijo} alt="" style={sitioDelGlobo(hueco)} className="absolute max-w-none mask-[radial-gradient(closest-side,black_88%,transparent)]" />
            )}
            {sinEscena
              ? tramo > 0 && <img src={islaDia} alt="" className="absolute inset-x-0 top-20 mx-auto w-[46rem] max-w-full lg:inset-x-auto lg:right-0 lg:top-1/2 lg:w-[58%] lg:-translate-y-1/2" />
              : (
                <SinEscena alFallar={() => setSinEscena(true)}>
                  <Suspense fallback={null}>
                    {/* En el móvil el dedo es para bajar: girar el globo se comía los gestos en diagonal. */}
                    <div className="absolute inset-0 max-lg:pointer-events-none">
                      <Escena estado={escena} etiqueta={destino.nombre} tapado={hueco.tapado} bajo={hueco.bajo} prisa={hueco.ancho < 1024 ? 1.7 : 1} alFallar={() => setSinEscena(true)} />
                    </div>
                  </Suspense>
                </SinEscena>
              )}
            <div className={cn(
              'pointer-events-none absolute inset-0 bg-linear-to-t from-[#13204a] from-30% via-[#13204a]/50 via-50% to-transparent to-70% transition-opacity duration-500 lg:hidden',
              tramo === 0 ? 'opacity-100' : 'opacity-0',
            )} />
          </div>

          <div className="pointer-events-none relative z-10 -mt-[100lvh]">
            <section ref={portada} className="flex min-h-svh flex-col justify-end px-5 pb-12 pt-24 text-white md:px-10 lg:justify-center lg:pb-0">
              <div ref={titular} className="max-w-xl">
                <h1 className="font-serif text-[2.75rem] font-medium leading-[1.02] tracking-tight md:text-7xl lg:max-w-md">Tú viajas. Nosotros lo preparamos.</h1>
                <p className="mt-4 max-w-lg text-lg leading-relaxed text-white/85 md:mt-5 lg:max-w-md">
                  Vuelos y hoteles comparados, un plan día a día en tu móvil y todos los enlaces listos para reservar.
                </p>
                <div className="pointer-events-auto mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
                  <Pedir />
                  <span className="text-sm text-white/75">{tarifa && `Desde ${euros(precioViaje(1, 1, tarifa))}. `}Pedirlo no te compromete.</span>
                </div>
              </div>
            </section>

            {/* Ancha: la tarjeta se queda quieta junto a la isla y cambia de texto. Móvil: se ve la isla y una hoja sube
                con el dedo; nada se queda clavado mientras se desliza. */}
            <section aria-label="Cómo funciona" className="pt-[62svh] lg:h-[160svh] lg:pt-0">
              <div className="pointer-events-auto rounded-t-[2rem] bg-[#fde8e4] px-5 pt-9 md:px-10 lg:pointer-events-none lg:sticky lg:top-0 lg:flex lg:h-svh lg:items-center lg:rounded-none lg:bg-transparent lg:pt-0">
                <div className="grid w-full gap-8 sm:grid-cols-2 lg:pointer-events-auto lg:max-w-md lg:grid-cols-1 lg:gap-0 lg:rounded-3xl lg:bg-background lg:p-9 lg:shadow-float">
                  {PASOS.map(([titulo, texto], i) => (
                    <div key={titulo} className={cn('lg:col-start-1 lg:row-start-1 lg:transition-[opacity,translate] lg:duration-500', Math.max(1, tramo) === i + 1 ? 'lg:opacity-100 lg:delay-200' : cn('lg:opacity-0', i ? 'lg:translate-y-3' : 'lg:-translate-y-3'))}>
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
          <AppEnVideo />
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
            {PUBLICADAS && <Link to="/condiciones" className="inline-flex h-11 items-center px-3 hover:text-foreground">Condiciones</Link>}
          </div>
        </div>
      </footer>
    </div>
  )
}

// Viajes reales, contados con lo que hay en su plan: días y ciudades, en orden.
// Tres maneras de viajar, no un recuento de viajes. Las rutas son de verdad.
const VIAJES = [
  { nombre: 'Londres', tipo: 'Una escapada', dias: 6, img: viajeLondres, fondo: 'from-[#a9cbe6] to-[#e6eef0]', texto: 'Una sola ciudad, bien aprovechada: lo imprescindible, y ratos para que cada uno haga lo suyo.' },
  { nombre: 'Bali', tipo: 'Una isla sin prisa', dias: 21, img: viajeBali, fondo: 'from-[#9fdccb] to-[#eef6dc]', texto: 'Escala en Singapur, templos y arrozales en Ubud, y unos días de playa en Gili Air y Nusa Penida.' },
  { nombre: 'Japón', tipo: 'Un país de punta a punta', dias: 20, img: viajeJapon, fondo: 'from-[#f3b98a] to-[#fde8e4]', texto: 'De Tokio a Kobe, con parada en los Alpes japoneses, Kioto, Hiroshima y Miyajima.' },
]

function Viajes() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-16 md:px-10 md:py-24">
      <h2 className="title-hero max-w-3xl text-balance">Tres días o tres semanas, a tu manera</h2>
      <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">Cada viaje pide un ritmo distinto. Estas rutas son nuestras; la tuya saldrá de lo que nos cuentes.</p>
      <ul className="mt-9 grid gap-4 lg:grid-cols-3 lg:gap-6">
        {VIAJES.map(v => (
          <li key={v.nombre} className={cn('grid grid-cols-[38%_1fr] items-center overflow-hidden rounded-3xl bg-linear-to-b text-[#2b1c14] sm:grid-cols-[16rem_1fr] lg:flex lg:flex-col lg:items-stretch', v.fondo)}>
            <img src={v.img} alt="" loading="lazy" width={860} height={670} className="h-auto w-full pl-3 lg:px-5 lg:pt-3" />
            <div className="py-5 pl-4 pr-5 lg:px-7 lg:pb-8 lg:pt-2">
              <p className="text-sm font-semibold text-[#8f3213]">{v.tipo}</p>
              <h3 className="mt-0.5 font-serif text-3xl font-medium tracking-tight lg:text-4xl">{v.nombre}<span className="ml-2.5 whitespace-nowrap font-sans text-base font-medium tracking-normal">{v.dias} días</span></h3>
              <p className="mt-2 leading-relaxed">{v.texto}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-col items-start gap-4 rounded-3xl border border-border bg-card p-6 sm:flex-row sm:items-center sm:justify-between md:px-8">
        <p>
          <span className="block font-serif text-2xl font-medium tracking-tight">¿Piensas en otro sitio?</span>
          <span className="mt-1 block text-muted-foreground">Dinos cuál. Y si aún no lo sabes, te proponemos nosotros.</span>
        </p>
        <Button variant="primary" size="lg" asChild><Link to="/solicitar">Contar mi viaje <ArrowRight aria-hidden="true" /></Link></Button>
      </div>
    </section>
  )
}

const FIGURAS = [fig1, fig2, fig5, fig6, fig3, fig4]

function Precio() {
  const { data: t, isError } = useTarifa()
  const [dias, setDias] = useState(7)
  const [personas, setPersonas] = useState(4)
  return (
    <section id="precio" className="scroll-mt-14 bg-sunken">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 md:px-10 md:py-24 lg:grid-cols-2 lg:gap-20">
        <div>
          <h2 className="title-hero">Un precio que sabes antes de empezar</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            {t ? <>
              {euros(t.porDia)} por día de viaje, para todo el grupo{t.minimo > 0 && `, con un mínimo de ${euros(t.minimo)}`}.
              {t.personaExtra > 0 && ` A partir de ${t.personas + 1} personas, ${euros(t.personaExtra)} más al día por cada una.`}
            </> : 'Un precio por día de viaje, para todo el grupo.'}
          </p>
          <ul className="mt-7 space-y-3 leading-relaxed">
            <li className="flex gap-3"><Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />Primero te confirmamos el precio. Solo empezamos si te encaja.</li>
            <li className="flex gap-3"><Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-primary" />Incluye {RONDAS === 2 ? 'dos' : RONDAS} rondas de cambios: en cada una nos mandas una lista con todo lo que cambiarías de la propuesta.</li>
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
              <p className="font-serif text-6xl font-medium tabular-nums tracking-tight">{t ? euros(precioViaje(dias, personas, t)) : isError ? <span className="text-2xl">Te lo decimos al contestarte</span> : <span className="animate-pulse text-muted-foreground">… €</span>}</p>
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
