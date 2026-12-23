import { useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { IconButton } from '@/design'
import { cn } from '@/lib/utils'
import torre from '@/assets/portada/portada-torre.webp'
import audio from '@/assets/portada/portada-audioguia.mp3'

// Un trozo de una audioguía de verdad, con sus tiempos: el texto se ilumina con la voz, como en la app.
const DURACION = 40
const FRASES: [number, string][] = [
  [0, 'Mirad la torre del reloj.'],
  [1.64, 'Todo el mundo la llama Big Ben, y todo el mundo se equivoca.'],
  [5.54, 'Big Ben es solo la campana grande que hay dentro, la que da las horas.'],
  [9.88, 'La torre se llamó durante siglo y medio Torre del Reloj, a secas, y desde 2012 es la Elizabeth Tower, en honor de Isabel II, que cumplía sesenta años en el trono.'],
  [21.15, 'Mide 96 metros, y cada una de las cuatro esferas tiene siete metros de diámetro.'],
  [26.88, 'Fijaos en el color de las agujas.'],
  [29.01, 'Durante casi un siglo fueron negras, hasta que en la última restauración los expertos rascaron capas de pintura y descubrieron que al principio eran de un azul intenso. Así las han dejado.'],
]
const reloj = (s: number) => `0:${String(Math.floor(s)).padStart(2, '0')}`

export function Audioguia() {
  const ref = useRef<HTMLAudioElement>(null)
  const [suena, setSuena] = useState(false)
  const [t, setT] = useState(0)
  const empezada = suena || t > 0
  const actual = FRASES.findLastIndex(([s]) => t >= s)

  const alternar = () => {
    const a = ref.current!
    if (a.paused) a.play().catch(() => setSuena(false))
    else a.pause()
  }
  const ir = (s: number) => { ref.current!.currentTime = s; setT(s) }

  return (
    <section id="audioguias" className="scroll-mt-14 overflow-hidden bg-[#14565f] text-white">
      <div className="mx-auto grid max-w-6xl items-center gap-x-20 gap-y-10 px-5 py-16 md:px-10 md:py-24 lg:grid-cols-2">
        <div>
          <h2 className="title-hero">Un guía que te habla al oído</h2>
          <p className="mt-4 max-w-lg text-lg leading-relaxed text-white/85">
            Audioguías hechas para tu viaje, incluidas en el precio. Te paras delante, le das al play y te cuenta qué estás viendo y en qué fijarte.
          </p>
          <ul className="mt-7 max-w-lg space-y-3 leading-relaxed text-white/85">
            <li><strong className="font-semibold text-white">Pensadas para quien va.</strong> No se cuenta igual una ciudad a unos adolescentes que a una pareja.</li>
            <li><strong className="font-semibold text-white">A tu aire.</strong> Paras, repites o saltas de una parada a otra, sin seguir a ningún grupo.</li>
            <li><strong className="font-semibold text-white">Sin gastar datos.</strong> Las descargas antes de salir y suenan sin conexión.</li>
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-lg pt-10">
          <div className="rounded-3xl bg-card p-5 text-card-foreground shadow-float md:p-7">
            <div className="flex min-h-32 flex-col justify-center pr-28 md:pr-36">
              <p className="text-sm text-muted-foreground">Londres, Westminster</p>
              <h3 className="mt-1 font-serif text-2xl font-medium leading-tight tracking-tight md:text-3xl">Big Ben no es la torre</h3>
            </div>
            <img src={torre} alt="" loading="lazy" width={420} height={1000} className="absolute right-5 top-0 h-48 w-auto md:right-8 md:h-52" />
            <div className="mt-4 flex items-center gap-4 border-t border-border pt-5">
              <IconButton label={suena ? 'Pausar la audioguía' : 'Escuchar un trozo de audioguía'} variant="primary" size="lg" className="size-16 shrink-0 [&_svg]:size-7" onClick={alternar}>
                {suena ? <Pause fill="currentColor" /> : <Play fill="currentColor" className="ml-0.5" />}
              </IconButton>
              <div className="min-w-0 flex-1">
                <input
                  type="range" min={0} max={DURACION} step={0.1} value={t} onChange={e => ir(Number(e.target.value))}
                  aria-label="Progreso del audio" aria-valuetext={`${reloj(t)} de ${reloj(DURACION)}`} className="block h-8 w-full accent-primary"
                />
                <p className="flex justify-between text-sm tabular-nums text-muted-foreground"><span>{empezada ? reloj(t) : 'Escucha un trozo'}</span><span>{reloj(DURACION)}</span></p>
              </div>
            </div>
            <p className="mt-4 leading-relaxed">
              {FRASES.map(([s, f], i) => (
                <span key={s} className={cn('transition-colors duration-300', empezada && i !== actual ? 'text-muted-foreground' : 'text-foreground')}>{f} </span>
              ))}
            </p>
          </div>
          {/* El texto entero está encima: hace de transcripción. */}
          <audio
            ref={ref} src={audio} preload="none"
            onPlay={() => setSuena(true)} onPause={() => setSuena(false)}
            onTimeUpdate={e => setT(Math.min(DURACION, e.currentTarget.currentTime))}
            onEnded={() => { setSuena(false); ir(0) }}
          />
        </div>
      </div>
    </section>
  )
}
