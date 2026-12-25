import { Suspense, lazy, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowRight, Clock, Send } from 'lucide-react'
import { Button, IconButton, Notice } from '@/design'
import { FALLBACK_COVERS } from '@/lib/coverFallbacks'
import { MARCA } from '@/lib/marca'
import { useParteVista } from '@/lib/analytics/pantalla'
import { useColorBarra } from '@/lib/colorBarra'
import { cn } from '@/lib/utils'
import { useSiempreClaro } from '@/store/a11yStore'
import {
  PASOS, RITMO, falta, nombreMes, primerPendiente, resumenGrupo, type Paso, type Respuestas,
} from '../../../supabase/functions/_shared/tripRequest'
import { borrarBorrador, guardarBorrador, leerBorrador } from './borrador'
import { destinoPorNombre } from './destinos'
import { SinEscena } from './escena/SinEscena'
import { colorArriba, estacionDe, type Encuadre, type EstadoEscena } from './escena/tipos'
import { PantallaPaso } from './pasos'
import { TITULOS } from './titulos'
import { Billete, Ruta, type DatosBillete } from './piezas'
import { enviarSolicitud } from './enviar'
import { Turnstile } from './Turnstile'

const Escena = lazy(() => import('./escena/Escena'))

type Momento = 'portada' | Paso | 'enviada'

const ENCUADRE: Partial<Record<Momento, Encuadre>> = {
  grupo: 'grupo', alojamiento: 'alojamiento', ritmo: 'camino', comida: 'mesa',
}
const EN_GLOBO: Momento[] = ['portada', 'destino', 'salida']
const ANCHO_PANEL = 512

function hoyLocal(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function cuandoTexto(r: Respuestas): string {
  if (r.fechasModo === 'flexibles') return r.mes ? `${nombreMes(r.mes)}, ${r.noches} noche${r.noches === 1 ? '' : 's'}` : ''
  const f = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
  return r.desde && r.hasta ? `${f(r.desde)} – ${f(r.hasta)}` : ''
}

export function RequestPage() {
  useSiempreClaro()
  const [params, setParams] = useSearchParams()
  const [r, setR] = useState(leerBorrador)
  const [enviada, setEnviada] = useState<{ billete: DatosBillete; prueba: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [sinEscena, setSinEscena] = useState(false)
  const [ancha, setAncha] = useState(() => window.matchMedia('(min-width: 1024px)').matches)
  const [id] = useState(() => crypto.randomUUID())
  const antispam = useRef<{ token: string | null; roto: boolean }>({ token: null, roto: false })
  const [control, setControl] = useState(0)          // cambia para pedir otro token
  const [web, setWeb] = useState('')                 // campo trampa: solo lo rellenan los robots
  const titulo = useRef<HTMLHeadingElement>(null)
  const cuerpo = useRef<HTMLDivElement>(null)
  const pie = useRef<HTMLElement>(null)
  const [hayMas, setHayMas] = useState(false)
  const hoy = hoyLocal()

  // El paso va en la dirección para que «atrás» en el móvil vuelva a la pregunta
  // anterior. No se puede saltar por delante de lo que falta por contestar.
  const pedido = PASOS.indexOf(params.get('paso') as Paso)
  const pendiente = PASOS.findIndex(p => falta(p, r, hoy) !== null)
  const indice = pendiente >= 0 ? Math.min(pedido, pendiente) : pedido
  const momento: Momento = enviada ? 'enviada' : indice < 0 ? 'portada' : PASOS[indice]

  // Se mide a qué pregunta llega cada visita, nunca lo que contesta. Lo que no se envía de verdad no cuenta como enviado.
  useParteVista(momento === 'portada' ? null : momento === 'enviada' && enviada?.prueba ? 'contacto' : momento)

  // Si la dirección pedía un paso más avanzado, se corrige: si no, al contestar
  // lo que faltaba se saltarían de golpe las preguntas de en medio.
  const adelantado = !enviada && indice >= 0 && indice !== pedido
  useEffect(() => {
    if (adelantado) setParams({ paso: PASOS[indice] }, { replace: true })
  }, [adelantado, indice, setParams])

  useEffect(() => { if (!enviada) guardarBorrador(r) }, [r, enviada])
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)'), f = () => setAncha(mq.matches)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])
  useEffect(() => {
    const antes = document.title
    document.title = `Tu viaje a medida · ${MARCA}`
    return () => { document.title = antes }
  }, [])
  const primera = useRef(true)
  useEffect(() => {
    if (primera.current) { primera.current = false; return }
    cuerpo.current?.scrollTo({ top: 0 })
    window.scrollTo({ top: 0 })
    titulo.current?.focus({ preventScroll: true })
  }, [momento])

  function poner(cambio: Partial<Respuestas>) {
    setError(null)
    setR(x => ({ ...x, ...cambio }))
  }
  const ir = (paso: Paso | null) => { setError(null); setParams(paso ? { paso } : {}) }

  async function seguir(e: FormEvent) {
    e.preventDefault()
    if (momento === 'portada' || momento === 'enviada') return
    const motivo = falta(momento, r, hoy)
    if (motivo) { setError(motivo); return }
    if (indice < PASOS.length - 1) { ir(PASOS[indice + 1]); return }
    const p = primerPendiente(r, hoy)
    if (p) { ir(p.paso); setError(p.motivo); return }
    setEnviando(true)
    setError(null)
    try {
      // La comprobación suele acabar antes que la persona; si no, se la espera.
      for (let i = 0; i < 40 && !antispam.current.token && !antispam.current.roto; i++) await new Promise(ok => setTimeout(ok, 200))
      const { token, roto } = antispam.current
      if (!token) {
        setError(roto
          ? 'No se ha podido cargar la comprobación antispam. Revisa la conexión o el bloqueador de anuncios y recarga la página. Alergias y accesibilidad habrá que escribirlas otra vez.'
          : 'Falta comprobar que eres una persona: marca la casilla de arriba y vuelve a pulsar.')
        return
      }
      const { prueba } = await enviarSolicitud(id, r, token, web)
      setEnviada({ billete, prueba })
      borrarBorrador()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se ha podido enviar. Inténtalo otra vez.')
      // El token se gasta al comprobarlo: para reintentar hace falta uno nuevo.
      antispam.current = { token: null, roto: false }
      setControl(n => n + 1)
    } finally {
      setEnviando(false)
    }
  }

  const destino = r.destinoModo === 'sitio' ? destinoPorNombre(r.destino) : null
  const billete: DatosBillete = {
    nombre: r.nombre.trim(), origen: r.salida.trim(), destino: r.destinoModo === 'sitio' ? r.destino.trim() : '', cuando: cuandoTexto(r), quienes: resumenGrupo(r),
  }

  const mesTexto = r.fechasModo === 'exactas' ? r.desde : r.mes
  const mes = mesTexto ? Number(mesTexto.slice(5, 7)) - 1 : null
  const interesesClave = r.intereses.join()
  const alojamiento = r.alojamiento.at(-1) ?? null
  const verOrigen = momento !== 'portada' && momento !== 'destino'
  const origen = verOrigen ? destinoPorNombre(r.salida) : null
  const escena = useMemo<EstadoEscena>(() => ({
    vista: EN_GLOBO.includes(momento) ? 'globo' : 'isla',
    encuadre: ENCUADRE[momento] ?? 'general',
    destino: momento === 'portada' || !destino ? null : { lat: destino.lat, lng: destino.lng },
    origen: origen ? { lat: origen.lat, lng: origen.lng } : null,
    sorpresa: r.destinoModo === 'sorpresa' && momento !== 'portada',
    estacion: estacionDe(mes, destino?.lat ?? null),
    adultos: r.adultos, menores: r.menores.length, alojamiento,
    ritmo: RITMO.findIndex(o => o.id === r.ritmo) + 1,
    intereses: interesesClave ? interesesClave.split(',') : [],
    noche: momento === 'comida', despegue: momento === 'enviada',
  }), [momento, destino, origen, r.destinoModo, mes, r.adultos, r.menores.length, alojamiento, r.ritmo, interesesClave])

  const portada = momento === 'portada'
  useColorBarra(colorArriba(escena), portada)

  // En el ordenador el panel puede parecer terminado sin estarlo: mientras el botón no se vea, se avisa.
  useEffect(() => {
    if (!ancha || !pie.current) return
    const o = new IntersectionObserver(([e]) => setHayMas(!e.isIntersecting), { threshold: 0.6 })
    o.observe(pie.current)
    return () => { o.disconnect(); setHayMas(false) }
  }, [ancha, momento])

  const claro = !EN_GLOBO.includes(momento) && momento !== 'comida' && !sinEscena

  return (
    <div className="min-h-svh bg-background lg:h-dvh lg:overflow-hidden">
      {/* svh y no dvh: en cada paso vuelve la barra del navegador, y con dvh la isla cambiaba de alto. */}
      <div className={cn(
        'fixed inset-x-0 top-0 overflow-hidden transition-[height] duration-700 ease-out lg:h-dvh',
        portada ? 'h-svh' : 'h-[42svh]',
      )} style={{ backgroundColor: colorArriba(escena) }}>
        {sinEscena
          ? <><img src={FALLBACK_COVERS[Math.max(0, indice) % FALLBACK_COVERS.length]} alt="" className="absolute inset-0 size-full object-cover" /><div className="photo-scrim absolute inset-0" /></>
          : (
            <SinEscena alFallar={() => setSinEscena(true)}>
              <Suspense fallback={null}>
                <Escena estado={escena} etiqueta={destino?.nombre ?? ''} tapado={!ancha ? 0 : portada ? -360 : ANCHO_PANEL + 24} bajo={!ancha && portada ? 260 : 0} alFallar={() => setSinEscena(true)} />
              </Suspense>
            </SinEscena>
          )}
      </div>

      <p className={cn(
        'pointer-events-none fixed left-5 top-5 z-10 font-serif text-2xl font-medium tracking-tight transition-colors duration-700 md:left-10 md:top-9 md:text-3xl',
        claro ? 'text-[#2b1c14]' : 'text-white',
      )}>{MARCA}</p>

      {portada && (
        <div className="pointer-events-none relative flex min-h-svh flex-col justify-end text-white">
          <div className="absolute inset-0 bg-linear-to-t from-[#13204a] via-[#13204a]/45 to-transparent lg:bg-linear-to-r lg:from-[#13204a]/80 lg:via-transparent" />
          <div className="relative max-w-2xl px-5 pb-10 md:px-10 md:pb-16 animate-rise">
            <h1 ref={titulo} tabIndex={-1} className="font-serif text-5xl font-medium leading-[1.02] tracking-tight outline-none md:text-7xl">¿A dónde te llevamos?</h1>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-white/85">
              Cuéntanos cómo te gusta viajar y te preparamos el viaje entero, día a día, para llevarlo en el móvil.
            </p>
            <div className="pointer-events-auto mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button variant="primary" size="lg" className="h-14 px-8" onClick={() => ir('destino')}>Empezar<ArrowRight aria-hidden="true" /></Button>
              <span className="flex items-center gap-2 text-sm text-white/75"><Clock className="size-4" aria-hidden="true" />Unos 4 minutos, sin compromiso</span>
            </div>
          </div>
        </div>
      )}

      {momento !== 'portada' && momento !== 'enviada' && (
        <form
          noValidate onSubmit={seguir}
          className="relative z-10 mt-[calc(42svh-1.75rem)] flex min-h-[calc(58svh+1.75rem)] flex-col rounded-t-3xl bg-background shadow-float animate-rise lg:absolute lg:inset-y-6 lg:right-6 lg:mt-0 lg:min-h-0 lg:rounded-3xl"
          style={ancha ? { width: ANCHO_PANEL } : undefined}
        >
          <header className="flex items-center gap-3 px-4 pb-2 pt-4 lg:px-6 lg:pt-5">
            <IconButton label="Volver" onClick={() => ir(indice > 0 ? PASOS[indice - 1] : null)}><ArrowLeft /></IconButton>
            <div className="flex-1"><Ruta actual={indice + 1} total={PASOS.length} /></div>
            <span className="w-11 text-right text-sm tabular-nums text-muted-foreground" aria-hidden="true">{indice + 1}/{PASOS.length}</span>
          </header>
          <div ref={cuerpo} className="flex-1 px-5 pb-4 pt-3 lg:overflow-y-auto lg:px-8">
            <div key={momento} className="animate-rise">
              <h1 ref={titulo} tabIndex={-1} className="font-serif text-[2rem] font-medium leading-[1.08] tracking-tight outline-none lg:text-4xl">{TITULOS[momento].titulo}</h1>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground">{TITULOS[momento].nota}</p>
              {momento === 'contacto' && <div className="mt-6"><Billete {...billete} /></div>}
              <div className="mt-6 space-y-7"><PantallaPaso paso={momento} r={r} poner={poner} hoy={hoy} /></div>
              {momento === 'contacto' && (
                <div className="mt-5">
                  <Turnstile key={control} alCambiar={token => { antispam.current = { token, roto: false } }} alFallar={() => { antispam.current.roto = true }} />
                  <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
                    <input type="text" name="web" tabIndex={-1} autoComplete="off" value={web} onChange={e => setWeb(e.target.value)} />
                  </div>
                </div>
              )}
            </div>
            {/* El botón va al final y no fijo: siempre a la vista, se pulsaba sin ver que había más preguntas debajo. */}
            <footer ref={pie} className="pt-8">
              <p role="alert" className={cn('text-sm font-medium text-destructive', error && 'mb-2.5')}>{error}</p>
              <Button type="submit" variant="primary" size="lg" block loading={enviando} className="mb-3.5">
                {momento === 'contacto' ? <>Enviar solicitud{!enviando && <Send aria-hidden="true" />}</> : <>Seguir<ArrowRight aria-hidden="true" /></>}
              </Button>
              <div className="pb-safe" />
            </footer>
          </div>
          {hayMas && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center rounded-b-3xl bg-linear-to-t from-background via-background/85 to-transparent pb-4 pt-12" aria-hidden="true">
              <button
                type="button" tabIndex={-1}
                className="pointer-events-auto flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium shadow-sm"
                onClick={() => cuerpo.current?.scrollBy({ top: cuerpo.current.clientHeight * 0.7, behavior: 'smooth' })}
              >Hay más abajo<ArrowDown className="size-4" /></button>
            </div>
          )}
        </form>
      )}

      {enviada && (
        <section
          className="relative z-10 mt-[calc(42svh-1.75rem)] min-h-[calc(58svh+1.75rem)] overflow-x-clip rounded-t-3xl bg-background px-5 pb-10 pt-8 shadow-float animate-rise lg:absolute lg:bottom-auto lg:right-6 lg:top-1/2 lg:mt-0 lg:min-h-0 lg:-translate-y-1/2 lg:rounded-3xl lg:px-8"
          style={ancha ? { width: ANCHO_PANEL } : undefined}
        >
          <h1 ref={titulo} tabIndex={-1} className="font-serif text-4xl font-medium leading-[1.05] tracking-tight outline-none">¡Despegamos{enviada.billete.nombre && `, ${enviada.billete.nombre.split(' ')[0]}`}!</h1>
          <p className="mb-7 mt-3 text-[0.9375rem] leading-relaxed text-muted-foreground">Hemos recibido tu solicitud. La leemos con calma y te contestamos por correo con el precio y los siguientes pasos.</p>
          <Billete {...enviada.billete} cortada />
          {enviada.prueba && <div className="mt-7"><Notice tone="warning">Vista previa: esta solicitud no se ha enviado a ningún sitio.</Notice></div>}
          <Button asChild variant="ghost" className="mt-6"><Link to="/privacidad">Qué hacemos con tus datos</Link></Button>
        </section>
      )}
    </div>
  )
}
