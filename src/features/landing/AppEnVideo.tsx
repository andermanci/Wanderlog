import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { cn } from '@/lib/utils'
import video from '@/assets/portada/portada-app.mp4'
import poster from '@/assets/portada/portada-app.webp'

// Grabación de la app real. `desde` es el segundo en que empieza cada parte:
// si se vuelve a grabar, hay que ajustarlos.
const PARTES = [
  { desde: 0, corto: 'Cada día', titulo: 'Cada día, pensado', texto: 'A qué hora, qué ver y cuánto se tarda de un sitio a otro, al ritmo que nos digas.' },
  { desde: 9.63, corto: 'Audioguía', titulo: 'Audioguía en las visitas principales', texto: 'Le das al play y te lo cuenta mientras miras. También puedes leerlo.' },
  { desde: 21.4, corto: 'Mapa', titulo: 'El mapa de lo que toca hoy', texto: 'Las paradas en orden, con su hora. Y si descargas el viaje, consultas el plan sin conexión.' },
  { desde: 26.13, corto: 'Reservas', titulo: 'Las reservas, listas para pulsar', texto: 'Abres el enlace, pagas tú a tu nombre y la marcas. Siempre sabes qué falta y cuánto suma.' },
]

// CC BY pide nombrar a quien hizo la foto. Las otras dos son CC0.
const FOTOS = [
  { sitio: 'Fushimi Inari', autor: 'baggio4ever', licencia: 'CC BY 3.0', url: 'https://commons.wikimedia.org/wiki/File:Fushimi_Inari_Shrine_%E4%BC%8F%E8%A6%8B%E7%A8%B2%E8%8D%B7%E5%A4%A7%E7%A4%BE17_-_panoramio.jpg' },
  { sitio: 'Tofuku-ji', autor: 'Chi King', licencia: 'CC BY 3.0', url: 'https://commons.wikimedia.org/wiki/File:Tofukuji_500px_photo_(188687429).jpg' },
  { sitio: 'Nanzen-ji', autor: '663highland', licencia: 'CC BY 2.5', url: 'https://commons.wikimedia.org/wiki/File:Kyoto_Nanzenji01s5s4272.jpg' },
  { sitio: 'Camino del Filósofo', autor: 'Stephan Ridgway from Brisbane, Australia', licencia: 'CC BY 2.0', url: 'https://commons.wikimedia.org/wiki/File:Philosophers_Walk,_Kyoto_(49073313687).jpg' },
  { sitio: 'Ginkaku-ji', autor: 'Oilstreet', licencia: 'CC BY 2.5', url: 'https://commons.wikimedia.org/wiki/File:Ginkakuji_Kyoto03-r.jpg' },
]

export function AppEnVideo() {
  const ref = useRef<HTMLVideoElement>(null)
  const barra = useRef<HTMLSpanElement>(null)
  const [n, setN] = useState(0)
  const [enMarcha, setEnMarcha] = useState(false)
  // Quien lo para no quiere que arranque solo al volver a pasar por aquí. Con
  // «reducir movimiento» o ahorro de datos nace parado.
  const parado = useRef(false)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    const ahorro = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    parado.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!ahorro
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) v.pause()
      else if (!parado.current) v.play().catch(() => {})
    }, { threshold: 0.4 })
    io.observe(v)
    return () => io.disconnect()
  }, [])

  function alAvanzar() {
    const v = ref.current
    if (!v) return
    const i = PARTES.findLastIndex(p => v.currentTime >= p.desde - 0.05)
    setN(i)
    const fin = PARTES[i + 1]?.desde ?? v.duration
    if (barra.current && fin) barra.current.style.transform = `scaleX(${Math.min(1, (v.currentTime - PARTES[i].desde) / (fin - PARTES[i].desde))})`
  }
  function ir(i: number) {
    const v = ref.current
    if (!v) return
    setN(i)
    parado.current = false
    v.currentTime = PARTES[i].desde
    v.play().catch(() => {})
  }
  function alternar() {
    const v = ref.current
    if (!v) return
    parado.current = !v.paused
    if (v.paused) v.play().catch(() => {})
    else v.pause()
  }

  return (
    <section className="bg-linear-to-b from-[#fde8e4] to-background to-60% dark:from-background">
      <div className="mx-auto grid max-w-6xl items-center gap-x-20 gap-y-8 px-5 py-16 md:px-10 md:py-24 lg:grid-cols-[1fr_auto]">
        <div className="min-w-0">
          <h2 className="title-hero max-w-lg">Todo el viaje, en tu móvil</h2>
          <p className="mt-4 max-w-lg text-lg leading-relaxed text-muted-foreground">Lo revisa una persona antes de llegarte, y lo compartes con quien viaje contigo.</p>
          <div role="group" aria-label="Partes del vídeo" className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:-mx-5 lg:grid-cols-1 lg:gap-1">
            {PARTES.map((p, i) => (
              <button
                key={p.corto} type="button" aria-pressed={n === i} onClick={() => ir(i)}
                className={cn(
                  'relative min-h-11 overflow-hidden rounded-full px-3 text-sm font-medium transition-colors lg:rounded-2xl lg:px-5 lg:py-3.5 lg:text-left',
                  n === i ? 'bg-foreground text-background lg:bg-card lg:text-foreground lg:shadow-raised' : 'bg-card text-foreground lg:bg-transparent lg:hover:bg-card/60',
                )}
              >
                <span className="lg:hidden">{p.corto}</span>
                <span className="hidden font-serif text-2xl font-medium tracking-tight lg:block">{p.titulo}</span>
                <span className="mt-1 hidden text-base font-normal leading-relaxed text-muted-foreground lg:block">{p.texto}</span>
                {/* Por dónde va esta parte. `transition` une los avisos del vídeo, que llegan cuatro veces por segundo. */}
                {n === i && (
                  <span aria-hidden="true" className="mt-3 hidden h-0.5 overflow-hidden rounded-full bg-border lg:block">
                    <span ref={barra} style={{ transform: 'scaleX(0)' }} className="block h-full origin-left rounded-full bg-primary transition-transform duration-300 ease-linear" />
                  </span>
                )}
              </button>
            ))}
          </div>
          <p className="mt-4 min-h-20 leading-relaxed text-muted-foreground lg:hidden">{PARTES[n].texto}</p>
        </div>

        <figure className="mx-auto w-[18.5rem] lg:w-80">
          <div className="relative rounded-[2.75rem] bg-[#21160f] p-2.5 shadow-float ring-1 ring-white/10">
            <video
              ref={ref} src={video} poster={poster} width={540} height={996} muted loop playsInline preload="none"
              aria-label="La app en uso: el plan de un día en Kioto, la audioguía de un santuario, el mapa y la lista de reservas"
              onTimeUpdate={alAvanzar} onPlay={() => setEnMarcha(true)} onPause={() => setEnMarcha(false)}
              className="block h-auto w-full rounded-[2.2rem] bg-[#fbf8f3]"
            />
            <button
              type="button" onClick={alternar} aria-label={enMarcha ? 'Parar el vídeo' : 'Ver el vídeo'}
              className={cn(
                'absolute grid place-items-center rounded-full text-white shadow-raised transition-colors',
                enMarcha ? '-bottom-3 -right-3 size-11 bg-[#21160f] ring-1 ring-white/15 hover:bg-[#3a2a20]' : 'inset-0 m-auto size-18 bg-primary',
              )}
            >
              {enMarcha ? <Pause className="size-4.5 fill-current" aria-hidden="true" /> : <Play className="ml-1 size-7 fill-current" aria-hidden="true" />}
            </button>
          </div>
          <figcaption className="mt-5 text-center text-sm text-muted-foreground">
            La app de verdad, con un viaje y unos precios de ejemplo.
            <details className="mt-1">
              <summary className="inline-block cursor-pointer py-1 underline underline-offset-2">Autoría de las fotos</summary>
              <ul className="mt-1 space-y-0.5 text-xs">
                {FOTOS.map(f => <li key={f.url}>{f.sitio}: <a href={f.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{f.autor}</a>, {f.licencia}</li>)}
              </ul>
            </details>
          </figcaption>
        </figure>
      </div>
    </section>
  )
}
