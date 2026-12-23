import { ArrowLeft, ArrowRight, ChevronRight, CloudRain, Footprints, GitFork, MessageSquare, TriangleAlert } from 'lucide-react'
import { Badge, Button, Notice } from '@/design'
import { cn, formatDate } from '@/lib/utils'
import { elegida, fechaTexto, QUITAR, type Aviso, type Bloque, type Dia, type Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import { A_PIE, type Tramo } from '../../../../supabase/functions/_shared/ruta'
import { nombreCiudad } from './ciudades'
import { useEligiendo } from './contexto'
import { BotonMapa, Elegir, Enlaces, Gente, Nota, Quitado } from './Elegir'
import { baseDe, fotoDia, ICONO, numerar, poner, sitioDe } from './elecciones'
import { FotoSitio } from './Foto'
import { duracion, euros, tramo } from './formato'
import { idPin } from './vistas'

/** Todos los días de un vistazo, agrupados por dónde se duerme. */
export function TodosLosDias({ p, cambian, abrir }: { p: Propuesta; cambian: Set<string>; abrir: (f: string) => void }) {
  const { m, pais } = useEligiendo()
  const grupos: { clave: string; titulo: string; nota: string; dias: { d: Dia; n: number }[] }[] = []
  p.dias.forEach((d, i) => {
    const b = baseDe(p, d.fecha), clave = b?.id ?? 'camino', ultimo = grupos[grupos.length - 1]
    if (ultimo?.clave === clave) ultimo.dias.push({ d, n: i + 1 })
    else grupos.push({ clave, titulo: b ? nombreCiudad(b.lugar) : i ? 'De vuelta' : 'De camino', nota: b ? tramo(b.desde, b.hasta) : '', dias: [{ d, n: i + 1 }] })
  })
  return (
    <div className="space-y-8">
      {grupos.map((g, i) => (
        <section key={i} aria-label={g.titulo}>
          <h2 className="title-section mb-3 flex flex-wrap items-baseline gap-x-2">{g.titulo}{g.nota && <span className="text-sm font-normal text-muted-foreground">{g.nota}</span>}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {g.dias.map(({ d, n }) => {
              const elecciones = d.bloques.filter(b => b.opciones.length > 1).length, notas = [d.fecha, ...d.bloques.map(b => b.id)].some(k => m.notas[k]), quitados = d.bloques.some(b => m.elige[b.id] === QUITAR)
              return (
                <li key={d.fecha}>
                  <button type="button" onClick={() => abrir(d.fecha)} className="group relative block h-44 w-full overflow-hidden rounded-2xl text-left text-white shadow-card transition-transform duration-300 hover:-translate-y-0.5">
                    <FotoSitio sitio={fotoDia(p, d, pais)} icono={ICONO[d.bloques[0]?.tipo ?? 'libre']} className="absolute inset-0 size-full transition-transform duration-700 group-hover:scale-105" />
                    <span className="absolute inset-0 bg-linear-to-t from-black/85 via-black/30 to-black/10" />
                    <span className="absolute left-3 top-3 flex gap-1.5">
                      <span className="rounded-full bg-black/45 px-2.5 py-1 text-xs font-semibold backdrop-blur">Día {n}</span>
                      {cambian.has(d.fecha) && <Badge tone="info" solid>Ha cambiado</Badge>}
                      {elecciones > 0 && <span className="grid size-6 place-items-center rounded-full bg-black/45 backdrop-blur"><GitFork className="size-3.5" aria-label="Con opciones para elegir" /></span>}
                      {(notas || quitados) && <span className="grid size-6 place-items-center rounded-full bg-primary"><MessageSquare className="size-3.5" aria-label="Con cambios tuyos" /></span>}
                    </span>
                    <span className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-2">
                      <span className="min-w-0">
                        <span className="block text-xs capitalize text-white/80">{formatDate(d.fecha, 'EEEE d')}</span>
                        <span className="line-clamp-2 block font-serif text-lg font-medium leading-tight">{d.titulo || d.zona}</span>
                      </span>
                      <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Parada({ b, t }: { b: Bloque; t?: Tramo & { n: number } }) {
  const { m, marcar, cerrada, nuevas } = useEligiendo()
  const o = elegida(b, m), Icono = ICONO[b.tipo], varias = b.opciones.length > 1
  return (
    <li className="relative pl-11 not-last:pb-7">
      <span className="absolute bottom-0 left-4 top-8 w-px border-l-2 border-dotted border-border-strong" aria-hidden="true" />
      <span className={cn('absolute left-0 top-0 grid size-8 place-items-center rounded-full text-sm font-bold tabular-nums', t?.n ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground')} aria-hidden="true">{t?.n || <Icono className="size-4" />}</span>
      <p className="flex min-h-8 flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
        {b.hora && <span className="font-semibold tabular-nums text-foreground">{b.hora}</span>}
        {[b.minutos ? duracion(b.minutos) : '', b.fija ? 'hora fija' : ''].filter(Boolean).join(' · ')}
        {t && t.minutos !== null && t.minutos > 0 && <span className="rounded-full bg-secondary px-2 py-0.5 text-xs">a {duracion(t.minutos)}{t.bloque.modo ? `, ${t.bloque.modo}` : t.km === null ? '' : t.km <= A_PIE ? ' a pie' : ' en transporte'}{t.bloque.traslado === null ? ' (aprox.)' : ''}</span>}
      </p>
      {!o ? <div className="mt-1"><Quitado e={b} /></div> : varias ? <div className="mt-2"><Elegir e={b} nombre={b.opciones[0].titulo} icono={Icono} quitable plegada /></div> : (
        <div className="mt-1">
          <div className="flex gap-4">
            <div className="min-w-0 flex-1 space-y-1.5">
              <h3 className="font-serif text-lg font-medium leading-snug">{o.titulo}{nuevas.has(idPin(b, o)) && <Badge tone="info" className="ml-2 align-middle font-sans">Nuevo</Badge>}{o.precio !== null && <span className="ml-2 font-sans text-sm font-normal tabular-nums text-muted-foreground">{euros(o.precio)}</span>}</h3>
              {o.porque && <p className="text-[0.9375rem]">{o.porque}</p>}
              {o.detalle && <p className="whitespace-pre-line text-sm text-muted-foreground">{o.detalle}</p>}
              <Gente o={o} />
            </div>
            {(o.place_id || o.fotos.length > 0) && <FotoSitio sitio={sitioDe(o)} icono={Icono} className="size-24 shrink-0 rounded-xl sm:h-28 sm:w-36" />}
          </div>
          <Enlaces e={b} o={o} />
          <Nota id={b.id} de={o.titulo}><Button variant="ghost" size="sm" disabled={cerrada} className="text-muted-foreground" onClick={() => marcar(poner(b, QUITAR))}>Quitar<span className="sr-only"> {o.titulo}</span></Button></Nota>
        </div>
      )}
    </li>
  )
}

export function UnDia({ p, d, n, tramos, aPie, avisos, abrir }: { p: Propuesta; d: Dia; n: number; tramos: Tramo[]; aPie: number; avisos: Aviso[]; abrir: (f: string | null) => void }) {
  const { pais } = useEligiendo()
  const con = new Map(numerar(tramos).map(t => [t.bloque.id, t])), antes = p.dias[n - 2], luego = p.dias[n]
  return (
    <article>
      <header className="relative -mx-5 -mt-2 mb-6 h-60 overflow-hidden text-white sm:mx-0 sm:rounded-2xl">
        <FotoSitio sitio={fotoDia(p, d, pais)} className="absolute inset-0 size-full" />
        <span className="absolute inset-0 bg-linear-to-t from-black/85 via-black/55 to-black/20" />
        <Button size="sm" variant="secondary" className="absolute left-4 top-4" onClick={() => abrir(null)}><ArrowLeft aria-hidden="true" />Todos los días</Button>
        <div className="absolute inset-x-5 bottom-4">
          <p className="text-sm text-white/85">Día {n} · {fechaTexto(d.fecha)}</p>
          <h1 tabIndex={-1} className="font-serif text-3xl font-medium leading-tight tracking-tight outline-none sm:text-4xl">{d.titulo || d.zona}</h1>
          <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-white/85">{d.titulo && d.zona}{aPie >= 0.5 && <span className="inline-flex items-center gap-1"><Footprints className="size-4" aria-hidden="true" />{aPie.toFixed(1).replace('.', ',')} km andando</span>}</p>
        </div>
      </header>
      {d.resumen && <p className="mb-6 whitespace-pre-line text-[1.0625rem] leading-relaxed">{d.resumen}</p>}
      <Descuadres avisos={avisos} className="mb-6" />
      <BotonMapa vista={d.fecha} className="mb-6">Ver el día en el mapa</BotonMapa>
      <ol>{d.bloques.map(b => <Parada key={b.id} b={b} t={con.get(b.id)} />)}</ol>
      {d.plan_b && <p className="mt-6 flex gap-2.5 rounded-xl bg-sunken p-4 text-sm"><CloudRain className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><span><span className="font-medium">Plan B: </span>{d.plan_b}</span></p>}
      <Nota id={d.fecha} de={`el ${fechaTexto(d.fecha)}, el día entero`} rotulo={`¿Cambiarías algo del ${fechaTexto(d.fecha)}?`} abierta />
      <nav aria-label="Otros días" className="mt-8 flex justify-between gap-3">
        {antes ? <Button variant="outline" onClick={() => abrir(antes.fecha)}><ArrowLeft aria-hidden="true" />Día {n - 1}</Button> : <span />}
        {luego ? <Button variant="outline" onClick={() => abrir(luego.fecha)}>Día {n + 1}<ArrowRight aria-hidden="true" /></Button> : <Badge tone="success">El último día</Badge>}
      </nav>
    </article>
  )
}

/** Lo que deja de cuadrar por lo que se ha elegido. */
export function Descuadres({ avisos, className }: { avisos: Aviso[]; className?: string }) {
  if (!avisos.length) return null
  return (
    <Notice tone="warning" icon={TriangleAlert} title="Con lo que has elegido" className={className}>
      <ul className="space-y-1">{avisos.map((a, i) => <li key={i}>{a.texto}</li>)}</ul>
      <p className="mt-1">Puedes dejarlo así: Claude reajustará el día.</p>
    </Notice>
  )
}
