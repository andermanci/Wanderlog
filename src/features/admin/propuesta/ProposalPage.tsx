import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Hourglass, Inbox, Sparkles, TriangleAlert, X } from 'lucide-react'
import { Button, Card, Chip, Empty, IconButton, Notice, Page, Switch, Textarea } from '@/design'
import { useAdminRequest, useAnswerProposal, useProposal } from '@/lib/queries/admin'
import { cn } from '@/lib/utils'
import { Mapa3D, useToneHex, type Enfoque, type LatLng, type Pin3D } from '@/features/maps'
import { destinoPorNombre } from '@/features/request/destinos'
import type { AdminProposal, AdminRequest } from '@/types/database'
import { textoRespuesta } from '../../../../supabase/functions/_shared/encargo'
import { aplicar, elegida, fechaTexto, limpiarMarcas, limpiarPropuesta, obligaARehacer, total, type Accion, type Eleccion, type Marcas, type Opcion, type Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import { avisosNuevos, contexto, recorrido } from '../../../../supabase/functions/_shared/ruta'
import { cuentas, textoDestino } from '../../../../supabase/functions/_shared/tripRequest'
import { TablaSkeleton } from '../piezas'
import { nombreCiudad, useCiudades, type Ciudades } from './ciudades'
import { Eligiendo, type Marcar } from './contexto'
import { Descuadres, TodosLosDias, UnDia } from './Dias'
import { Elegir, Nota } from './Elegir'
import { MisCambios } from './MisCambios'
import { ICONO, numerar, poner } from './elecciones'
import { FotoSitio } from './Foto'
import { diferencia, euros, tramo } from './formato'
import { ListaAvisos, Repaso } from './Repaso'
import { Fechas, Recorrido, Rutas } from './Ruta'

export function ProposalPage() {
  const { requestId } = useParams<{ requestId: string }>()
  const s = useAdminRequest(requestId), f = useProposal(requestId)
  const back = { to: `/admin/solicitudes/${requestId}`, label: 'La solicitud' }
  if (s.isLoading || f.isLoading) return <Page back={back} width="wide"><TablaSkeleton /></Page>
  if (s.isError || f.isError) {
    return <Page back={back}><Notice tone="danger" title="No se ha podido cargar la propuesta" action={<Button variant="outline" size="sm" onClick={() => { s.refetch(); f.refetch() }}>Reintentar</Button>} /></Page>
  }
  if (!s.data || !f.data) {
    return (
      <Page back={back}>
        <Empty icon={Inbox} title="Todavía no hay propuesta" description="Copia el encargo desde la solicitud y pásaselo a Claude. Cuando la guarde, aparecerá aquí.">
          <Button asChild variant="outline"><Link to={back.to}>Ir a la solicitud</Link></Button>
        </Empty>
      </Page>
    )
  }
  return <Asistente key={f.data.id} s={s.data} f={f.data} volver={back.to} />
}

const FASES = { ruta: 'La ruta', vuelos: 'Transporte', dormir: 'Dormir', planes: 'Planes', dias: 'Día a día', extras: 'Extras', final: 'Repaso' } as const
interface Paso { id: string; fase: keyof typeof FASES; corto: string }

function pasosDe(p: Propuesta, lista: boolean): Paso[] {
  const x: Paso[] = []
  if (p.claves.length || p.avisos.some(a => a.nivel === 'grave')) x.push({ id: 'claves', fase: 'ruta', corto: 'Lo que conviene saber' })
  if (p.rutas.length > 1) x.push({ id: 'ruta', fase: 'ruta', corto: 'La ruta' })
  if (p.fechas.length > 1) x.push({ id: 'fechas', fase: 'ruta', corto: 'Las fechas' })
  if (p.transportes.length) x.push({ id: 'vuelos', fase: 'vuelos', corto: 'El transporte' })
  for (const b of p.bases) x.push({ id: `dormir-${b.id}`, fase: 'dormir', corto: `Dormir en ${nombreCiudad(b.lugar)}` })
  for (const d of p.dias) for (const b of d.bloques) if (b.opciones.length > 1) x.push({ id: `plan-${b.id}`, fase: 'planes', corto: `Un plan para el ${fechaTexto(d.fecha)}` })
  if (p.dias.length) x.push({ id: 'dias', fase: 'dias', corto: 'El viaje, día a día' })
  if (p.ajustes.length) x.push({ id: 'ideas', fase: 'extras', corto: 'Ideas para mejorarlo' })
  if (p.preguntas.length) x.push({ id: 'preguntas', fase: 'extras', corto: 'Las preguntas de Claude' })
  if (lista) x.push({ id: 'final', fase: 'final', corto: 'El repaso' })
  return x
}

function useAncha() {
  const [v, setV] = useState(() => matchMedia('(min-width: 1024px)').matches)
  useEffect(() => { const q = matchMedia('(min-width: 1024px)'), f = () => setV(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f) }, [])
  return v
}

type Guardado = 'si' | 'guardando' | 'error'

function Asistente({ s, f, volver }: { s: AdminRequest; f: AdminProposal; volver: string }) {
  const p = useMemo(() => limpiarPropuesta(f.content), [f.content])
  const [m, setM] = useState<Marcas>(() => limpiarMarcas(f.marcas))
  const [guardado, setGuardado] = useState<Guardado>('si')
  const { mutateAsync } = useAnswerProposal(s.id)
  const pendiente = useRef<{ m: Marcas; t: number } | null>(null)
  const lista = !!f.lista_at, cerrada = !lista || s.status === 'entregada'

  const guardar = (marcas: Marcas, accion?: Accion) => {
    if (pendiente.current) clearTimeout(pendiente.current.t)
    pendiente.current = null
    setGuardado('guardando')
    return mutateAsync({ id: f.id, marcas, accion }).then(() => setGuardado(g => pendiente.current ? g : 'si'), e => { setGuardado('error'); throw e })
  }
  const guardarRef = useRef(guardar)
  useEffect(() => { guardarRef.current = guardar })
  const marcar: Marcar = cambio => {
    if (cerrada) return
    // Dos cambios seguidos antes de repintar: el segundo parte del primero.
    const nuevo = { ...(pendiente.current?.m ?? m), ...cambio(pendiente.current?.m ?? m) }
    if (pendiente.current) clearTimeout(pendiente.current.t)
    setM(nuevo)
    setGuardado('guardando')
    pendiente.current = { m: nuevo, t: window.setTimeout(() => { guardarRef.current(nuevo).catch(() => {}) }, 700) }
  }
  // Lo último que se marca no se pierde al salir de la pantalla.
  useEffect(() => {
    const ya = () => { if (pendiente.current) guardarRef.current(pendiente.current.m).catch(() => {}) }
    const oculta = () => { if (document.visibilityState === 'hidden') ya() }
    document.addEventListener('visibilitychange', oculta)
    return () => { document.removeEventListener('visibilitychange', oculta); ya() }
  }, [])

  const ctx = useMemo(() => contexto(s.answers), [s.answers])
  const queda = useMemo(() => aplicar(p, m), [p, m])
  const nuevos = useMemo(() => avisosNuevos(p, m, ctx), [p, m, ctx])
  const suma = total(p, m), tope = cuentas(s.answers).paraViaje, pais = textoDestino(s.answers)
  const ciudades = useCiudades(p, pais)

  const [params, setParams] = useSearchParams()
  const pasos = useMemo(() => pasosDe(p, lista), [p, lista])
  const indice = pasos.findIndex(x => x.id === params.get('paso')), paso = pasos[indice] as Paso | undefined
  const dia = paso?.id === 'dias' ? p.dias.find(d => d.fecha === params.get('dia')) : undefined
  const ir = (id: string | null, d?: string | null) => setParams(id ? { paso: id, ...(d && { dia: d }) } : {})
  const ancha = useAncha(), panel = useRef<HTMLDivElement>(null), primera = useRef(true)
  const donde = `${paso?.id ?? ''}/${dia?.fecha ?? ''}`
  useEffect(() => {
    if (primera.current) { primera.current = false; return }
    panel.current?.scrollTo(0, 0)
    window.scrollTo(0, 0)
    document.querySelector<HTMLElement>('[data-paso] h1')?.focus({ preventScroll: true })
  }, [donde])

  const color = useToneHex('primary')
  const [sinMapa, setSinMapa] = useState(false)
  const escena = escenaDe({ p, queda, m, paso, dia: dia?.fecha, ciudades, salida: s.answers.salida, pais, ancha })
  const [entero, setEntero] = useState(false)
  const anchoPanel = Math.min(736, Math.round(window.innerWidth * 0.54))
  const base = paso?.fase === 'dormir' ? p.bases.find(b => `dormir-${b.id}` === paso.id) : undefined
  const deDia = paso?.fase === 'planes' ? p.dias.find(d => d.bloques.some(b => `plan-${b.id}` === paso.id)) : undefined
  const bloque = deDia?.bloques.find(b => `plan-${b.id}` === paso?.id)
  const deRuta = p.rutas.find(r => r.id === m.ruta) ?? p.rutas[0]
  const otra = obligaARehacer(p, m) && <Notice tone="info" title="Esto cambia todos los días" action={<Button variant="outline" size="sm" onClick={() => ir('final')}>Ir al repaso</Button>}>Puedes pedir ya la propuesta nueva, o seguir marcando lo que te guste de esta para que Claude lo tenga en cuenta.</Notice>

  const titular = (t: ReactNode, nota?: ReactNode) => (
    <header className="mb-6">
      <h1 tabIndex={-1} className="font-serif text-[2rem] font-medium leading-[1.08] tracking-tight outline-none lg:text-4xl">{t}</h1>
      {nota && <p className="mt-2 text-[1.0625rem] leading-relaxed text-muted-foreground">{nota}</p>}
    </header>
  )
  function contenido(): ReactNode {
    if (dia) {
      const r = recorrido(queda, queda.dias.find(d => d.fecha === dia.fecha)!)
      return <UnDia key={dia.fecha} p={p} d={dia} n={p.dias.indexOf(dia) + 1} tramos={r.tramos} aPie={r.aPie} avisos={nuevos.filter(a => a.fecha === dia.fecha)} abrir={x => ir('dias', x)} />
    }
    if (base) {
      const noches = Math.round((Date.parse(base.hasta) - Date.parse(base.desde)) / 86400000), ciudad = nombreCiudad(base.lugar)
      return (
        <>
          <header className="relative -mx-5 -mt-2 mb-6 h-52 overflow-hidden text-white sm:mx-0 sm:rounded-2xl">
            <FotoSitio sitio={{ busca: `${ciudad}, ${pais}`, cerca: ciudades.get(ciudad), radio: 80 }} className="absolute inset-0 size-full" />
            <span className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent" />
            <div className="absolute inset-x-5 bottom-4">
              <p className="text-sm text-white/85">{noches} {noches === 1 ? 'noche' : 'noches'} · {tramo(base.desde, base.hasta)}</p>
              <h1 tabIndex={-1} className="font-serif text-4xl font-medium leading-tight tracking-tight outline-none">¿Dónde dormir en {ciudad}?</h1>
            </div>
          </header>
          {(base.porque || base.lugar !== ciudad) && <p className="mb-6 text-[1.0625rem] leading-relaxed"><span className="font-medium">{base.lugar}.</span> {base.porque}</p>}
          <Elegir e={base} nombre={`alojamiento en ${base.lugar}`} icono={ICONO.hotel} hotelEn={`${ciudad}, ${pais}`} noches={noches} ejemplo="P. ej. «con piscina», «más céntrico», «no pases de 60 € la noche»" />
        </>
      )
    }
    if (bloque && deDia) {
      return (
        <>
          {titular('¿Qué plan prefieres?', <><span className="inline-block first-letter:uppercase">{fechaTexto(deDia.fecha)}</span>{bloque.hora && `, a las ${bloque.hora}`} · {deDia.titulo || deDia.zona}</>)}
          <Descuadres avisos={nuevos.filter(a => a.fecha === deDia.fecha)} className="mb-6" />
          <Elegir e={bloque} nombre={`plan del ${fechaTexto(deDia.fecha)}`} icono={ICONO[bloque.tipo]} quitable ejemplo="P. ej. «esto por la tarde», «busca algo más tranquilo»" />
          <Button variant="ghost" className="mt-3 -ml-3" onClick={() => ir('dias', deDia.fecha)}>Ver el día entero<ArrowRight aria-hidden="true" /></Button>
        </>
      )
    }
    switch (paso?.id) {
      case 'claves': {
        const graves = p.avisos.filter(a => a.nivel === 'grave')
        return (
          <>
            {titular('Lo que conviene saber', 'Lo que Claude ha descubierto al investigar y condiciona el viaje.')}
            {graves.length > 0 && (
              <Notice tone="warning" icon={TriangleAlert} title={graves.length === 1 ? 'Hay algo que no cuadra' : `Hay ${graves.length} cosas que no cuadran`} className="mb-6">
                <ListaAvisos xs={graves} />{p.motivo_avisos && <p className="mt-3"><span className="font-medium">Claude lo explica así: </span>{p.motivo_avisos}</p>}
              </Notice>
            )}
            <ul className="space-y-3">{p.claves.map((c, i) => <li key={i} className="flex gap-3.5 rounded-2xl bg-card p-4 text-[0.9375rem] leading-relaxed shadow-card"><Sparkles className="mt-1 size-4.5 shrink-0 text-accent-foreground" aria-hidden="true" />{c}</li>)}</ul>
            <Nota id="paso-claves" de="lo que conviene saber" abierta ejemplo="P. ej. «el calor no nos importa»" />
          </>
        )
      }
      case 'ruta': return <>{titular('¿Por dónde vamos?', 'Es lo primero que hay que decidir: lo demás depende de ella. Míralas en el mapa.')}<Rutas p={p} ciudades={ciudades} /><Nota id="paso-ruta" de="la ruta" rotulo="¿Cambiarías algo de la ruta?" abierta ejemplo="P. ej. «una noche menos en Hue y una más en la playa»" />{otra && <div className="mt-6">{otra}</div>}</>
      case 'fechas': return <>{titular('¿Cuándo sale mejor?', 'Lo que costaría el viaje entero en cada fecha.')}<Fechas p={p} /><Nota id="paso-fechas" de="las fechas" rotulo="¿Otras fechas?" abierta ejemplo="P. ej. «mira también a finales de septiembre»" />{otra && <div className="mt-6">{otra}</div>}</>
      case 'vuelos': return (
        <>
          {titular('¿Cómo llegan?', 'Precios del día en que los miró. Claude los vuelve a comprobar al crear el viaje.')}
          <div className="space-y-9">{p.transportes.map(t => <section key={t.id}><h2 className="title-section mb-3">{t.titulo}</h2><Elegir e={t} nombre={t.titulo} icono={/vuelo|avi[oó]n/i.test(t.titulo) ? ICONO.vuelo : ICONO.traslado} billete quitable ejemplo="P. ej. «sin escalas de noche», «salir desde Madrid»" /></section>)}</div>
        </>
      )
      case 'dias': return <>{titular('El viaje, día a día', 'Toca un día para ver el recorrido, comentarlo o quitar algo.')}<TodosLosDias p={p} abrir={x => ir('dias', x)} /></>
      case 'ideas': return (
        <>
          {titular('Ideas para mejorarlo', 'Activa las que te gusten.')}
          <div className="grid gap-4 sm:grid-cols-2">
            {p.ajustes.map(a => {
              const si = m.ajustes.includes(a.id)
              return (
                <label key={a.id} className={cn('flex cursor-pointer flex-col rounded-2xl border-2 bg-card p-5 shadow-card transition-colors', si ? 'border-primary' : 'border-transparent')}>
                  <span className="flex items-start justify-between gap-3">
                    <span className={cn('font-serif text-2xl font-medium tabular-nums', a.diferencia !== null && a.diferencia < 0 && 'text-success')}>{a.diferencia ? diferencia(a.diferencia) : a.diferencia === 0 ? 'Sin coste' : 'Sin precio'}</span>
                    <Switch checked={si} aria-label={a.titulo} disabled={cerrada} onCheckedChange={v => marcar(x => ({ ajustes: v ? [...x.ajustes, a.id] : x.ajustes.filter(i => i !== a.id) }))} />
                  </span>
                  <span className="mt-2 font-medium">{a.titulo}</span><span className="mt-1 text-sm text-muted-foreground">{a.detalle}</span>
                </label>
              )
            })}
          </div>
          <Nota id="paso-ideas" de="las ideas" rotulo="¿Se te ocurre otra idea?" abierta ejemplo="P. ej. «una cena especial, es nuestro aniversario»" />
        </>
      )
      case 'preguntas': return (
        <>
          {titular('Claude te pregunta', 'Lo que no sepas, déjalo en blanco: decidirá Claude.')}
          <div className="space-y-4">
            {p.preguntas.map(q => {
              const r = m.preguntas[q.id] ?? '', responde = (t: string) => marcar(x => ({ preguntas: { ...x.preguntas, [q.id]: t } }))
              return (
                <Card key={q.id} className="space-y-3">
                  <p className="font-serif text-xl font-medium leading-snug">{q.pregunta}</p>
                  {q.opciones.length > 0 && <div className="flex flex-wrap gap-2">{q.opciones.map(o => <Chip key={o} selected={r === o} disabled={cerrada} onClick={() => responde(r === o ? '' : o)}>{o}</Chip>)}</div>}
                  <Textarea rows={2} maxLength={1000} disabled={cerrada} aria-label={`Respuesta a: ${q.pregunta}`} placeholder={q.opciones.length ? 'O escríbelo tú' : 'Tu respuesta'} value={q.opciones.includes(r) ? '' : r} onChange={e => responde(e.target.value)} />
                </Card>
              )
            })}
          </div>
        </>
      )
      default: return <>{titular('Así queda el viaje', 'Repásalo y dile a Claude qué hacer.')}<Repaso p={p} suma={suma} tope={tope} ir={ir} previa={f.accion} respondida={!!f.accion && guardado === 'si'} texto={a => textoRespuesta(s.id, f.version, p, m, a, s.trip_id)} guardar={a => guardar(m, a)} /></>
    }
  }

  const mapa = sinMapa ? <div className="size-full bg-linear-to-b from-[#13204a] to-[#2f6d8f]" /> : (
    <Mapa3D {...escena} color={color} tapado={paso ? { right: ancha ? anchoPanel + 16 : 0 } : ancha ? { left: Math.round(window.innerWidth * 0.42) } : { bottom: Math.round(window.innerHeight * 0.52) }} interactivo={ancha} alPulsar={id => { const e = base ?? bloque; if (e) marcar(poner(e, id)) }} alFallar={() => setSinMapa(true)} />
  )
  if (!paso) {
    const noches = deRuta?.noches.reduce((n, x) => n + x.noches, 0) ?? 0
    return (
      <div className="relative min-h-svh overflow-hidden bg-[#0b1430] text-white">
        <div className="absolute inset-0">{mapa}</div>
        <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-[#0b1430] from-45% to-transparent to-75% lg:bg-linear-to-r lg:from-[#0b1430]/90 lg:from-15% lg:to-60%" />
        <Button asChild variant="secondary" size="sm" className="absolute left-4 top-[calc(1rem+env(safe-area-inset-top))] md:left-8 md:top-8"><Link to={volver}><ArrowLeft aria-hidden="true" />La solicitud</Link></Button>
        <div data-paso className="pointer-events-none relative flex min-h-svh max-w-2xl flex-col justify-end px-5 pb-8 pt-[38svh] md:px-10 md:pb-14 lg:justify-center lg:pt-24">
          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.1em] text-white/75">Propuesta {f.version} · {pais}</p>
          <h1 tabIndex={-1} className="font-serif text-4xl font-medium leading-[1.05] tracking-tight outline-none md:text-6xl">{p.titulo || 'Propuesta en marcha'}</h1>
          {deRuta && <p className="mt-4 text-sm font-medium text-white/90"><Recorrido lugares={deRuta.noches.map(n => nombreCiudad(n.lugar))} /></p>}
          {p.resumen && <p className={cn('mt-4 whitespace-pre-line text-[0.9375rem] leading-relaxed text-white/80 md:text-base lg:line-clamp-none', !entero && 'line-clamp-3')}>{p.resumen}</p>}
          {p.resumen.length > 160 && !entero && <button type="button" className="pointer-events-auto -mb-2 self-start py-2 text-sm font-semibold underline underline-offset-4 lg:hidden" onClick={() => setEntero(true)}>Leer más</button>}
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3">
            {[[p.dias.length, p.dias.length === 1 ? 'día' : 'días'], noches ? [noches, 'noches'] : null, suma ? [euros(suma), tope !== null ? `de ${euros(tope)}` : 'en total'] : null].map(x => x && <div key={x[1]}><dt className="sr-only">{x[1]}</dt><dd><span className="font-serif text-3xl font-medium tabular-nums">{x[0]}</span> <span className="text-sm text-white/75">{x[1]}</span></dd></div>)}
          </dl>
          {!lista && <p className="mt-6 flex items-start gap-2.5 rounded-xl bg-white/12 p-4 text-sm backdrop-blur"><Hourglass className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span><span className="font-semibold">Claude la está preparando.</span> Podrás marcar cosas cuando la termine; esto se actualiza solo.</span></p>}
          {pasos.length > 0 && (
            <div className="pointer-events-auto mt-8 flex flex-wrap items-center gap-3">
              <Button variant="primary" size="lg" className="h-14 px-8" onClick={() => ir(pasos[0].id)}>{lista ? 'Verla y elegir' : 'Ver lo que lleva'}<ArrowRight aria-hidden="true" /></Button>
              {lista && <Button variant="secondary" size="lg" className="h-14" onClick={() => ir('final')}>Ir al repaso</Button>}
            </div>
          )}
        </div>
      </div>
    )
  }

  const fases = (Object.keys(FASES) as (keyof typeof FASES)[]).map(id => ({ id, suyos: pasos.filter(x => x.fase === id) })).filter(x => x.suyos.length)
  const enFase = pasos.filter(x => x.fase === paso.fase), siguiente = pasos[indice + 1]
  return (
    <Eligiendo.Provider value={{ m, marcar, cerrada, pais }}>
      <div className="min-h-svh bg-background lg:h-dvh lg:overflow-hidden">
        <div className="fixed inset-x-0 top-0 h-[36svh] overflow-hidden bg-[#0b1430] lg:h-dvh">{mapa}</div>
        <div ref={panel} data-paso
          className="relative z-10 mt-[calc(36svh-1.75rem)] min-h-[calc(64svh+1.75rem)] rounded-t-3xl bg-background shadow-float lg:absolute lg:inset-y-4 lg:right-4 lg:mt-0 lg:min-h-0 lg:overflow-y-auto lg:rounded-3xl"
          style={ancha ? { width: anchoPanel } : undefined}>
          <header className="bar-glass sticky top-0 z-20 rounded-t-3xl border-b border-border px-4 pb-3 pt-3 sm:px-6">
            <div className="flex items-center gap-3">
              <IconButton label="Volver a la portada" onClick={() => ir(null)}><X /></IconButton>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{FASES[paso.fase]}{enFase.length > 1 && <span className="font-normal text-muted-foreground"> · {enFase.indexOf(paso) + 1} de {enFase.length}</span>}</p>
                <p className="text-xs text-muted-foreground" aria-live="polite">
                  {guardado === 'guardando' ? 'Guardando…' : guardado === 'error' ? <button type="button" className="font-medium text-destructive underline" onClick={() => guardar(m).catch(() => {})}>Sin guardar. Reintentar</button> : cerrada ? 'Solo lectura' : 'Guardado'}
                </p>
              </div>
              <MisCambios p={p} id={s.id} respondida={!!f.accion && guardado === 'si'} error={guardado === 'error'} asegurar={() => pendiente.current ? guardar(pendiente.current.m) : Promise.resolve()} />
              <p className="shrink-0 text-right leading-tight tabular-nums">
                <span className={cn('block font-serif text-xl font-medium', tope !== null && suma > tope && 'text-destructive')}>{euros(suma)}</span>
                {tope !== null && <span className="block text-xs text-muted-foreground">de {euros(tope)}</span>}
              </p>
            </div>
            <nav aria-label="Pasos" className="mt-2 flex gap-1.5">
              {fases.map(x => {
                const i = x.suyos.indexOf(paso), hecha = pasos.indexOf(x.suyos[0]) < indice
                return (
                  <button key={x.id} type="button" onClick={() => ir(x.suyos[0].id)} aria-current={i >= 0 ? 'step' : undefined} aria-label={FASES[x.id]} className="group min-w-0 flex-1 pt-2 text-left">
                    <span className="block h-1.5 overflow-hidden rounded-full bg-border"><span className="block h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: i >= 0 ? `${100 * (i + 1) / x.suyos.length}%` : hecha ? '100%' : '0%' }} /></span>
                    <span className={cn('mt-1 hidden truncate text-xs sm:block', i >= 0 ? 'font-semibold text-accent-foreground' : 'text-muted-foreground group-hover:text-foreground')}>{FASES[x.id]}</span>
                  </button>
                )
              })}
            </nav>
          </header>
          <main key={donde} className="animate-rise overflow-x-clip px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-7 sm:px-7">
            {contenido()}
            <footer className="mt-10 flex flex-wrap items-center gap-3 border-t border-border pt-6">
              <Button variant="ghost" onClick={() => dia ? ir('dias') : ir(pasos[indice - 1]?.id ?? null)}><ArrowLeft aria-hidden="true" />Atrás</Button>
              {siguiente && <Button variant="primary" size="lg" className="ml-auto h-auto min-h-12 max-w-full whitespace-normal py-2.5" onClick={() => ir(siguiente.id)}><span>Seguir<span className="block text-xs font-normal opacity-85">{siguiente.corto}</span></span><ArrowRight aria-hidden="true" /></Button>}
            </footer>
          </main>
        </div>
      </div>
    </Eligiendo.Provider>
  )
}

const punto = (o: Opcion): LatLng | null => o.lat !== null && o.lng !== null ? { lat: o.lat, lng: o.lng } : null
const Chincheta = ({ children, activa = true }: { children: ReactNode; activa?: boolean }) => (
  <span className="flex flex-col items-center drop-shadow-lg">
    <span className={cn('whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold shadow-raised transition-colors', activa ? 'bg-[#c2491d] text-white' : 'bg-white text-[#2b1c14]')}>{children}</span>
    <span className={cn('-mt-1 size-2.5 rotate-45', activa ? 'bg-[#c2491d]' : 'bg-white')} />
  </span>
)

const Numero = ({ children, title }: { children: ReactNode; title: string }) => <span title={title} className="grid size-8 place-items-center rounded-full border-2 border-white bg-[#c2491d] text-sm font-bold text-white shadow-raised">{children}</span>

/** Qué enseña el mapa en cada paso: adónde mira, qué pinta y qué línea dibuja. */
function escenaDe({ p, queda, m, paso, dia, ciudades, salida, pais, ancha }: {
  p: Propuesta; queda: Propuesta; m: Marcas; paso?: Paso; dia?: string; ciudades: Ciudades; salida: string; pais: string; ancha: boolean
}): { enfoque: Enfoque; pines: Pin3D[]; linea: LatLng[] } {
  const ruta = p.rutas.find(r => r.id === m.ruta) ?? p.rutas[0]
  const nombres = ruta ? ruta.noches.map(n => ({ n: nombreCiudad(n.lugar), noches: n.noches })) : p.bases.map(b => ({ n: nombreCiudad(b.lugar), noches: 0 }))
  const paradas = nombres.flatMap(x => { const c = ciudades.get(x.n); return c ? [{ ...x, ...c }] : [] })
  const pinesRuta: Pin3D[] = paradas.filter((x, i) => paradas.findIndex(y => y.n === x.n) === i).map((x, i) => ({ id: `c-${x.n}`, lat: x.lat, lng: x.lng, z: 20 - i, contenido: ancha ? <Chincheta>{x.n}</Chincheta> : <Numero title={x.n}>{i + 1}</Numero> }))
  const destino = paradas[0] ?? destinoPorNombre(pais) ?? { lat: 20, lng: 0 }, origen = destinoPorNombre(salida)
  const todo: Enfoque = { clave: `ruta-${ruta?.id}-${paradas.length}`, puntos: paradas.length ? paradas : [destino], zoom: 8.5, inclinacion: ancha ? 48 : 25, rumbo: ancha ? -12 : 0 }
  const opciones = (e: Eleccion, zoom: number, si: LatLng | null, rotulo: (o: Opcion) => string) => {
    const con = e.opciones.flatMap(o => { const c = punto(o); return c ? [{ o, c }] : [] }), actual = elegida(e, m)
    return {
      enfoque: { clave: `e-${e.id}`, puntos: con.length ? con.map(x => x.c) : [si ?? destino], zoom, inclinacion: 62, rumbo: 25, giro: true },
      pines: con.map(({ o, c }): Pin3D => ({ id: o.id, ...c, z: o === actual ? 9 : 1, pulsable: true, contenido: <Chincheta activa={o === actual}>{rotulo(o)}</Chincheta> })),
      linea: [],
    }
  }
  if (!paso) return { enfoque: { clave: `portada-${paradas.length > 0}`, puntos: [destino], zoom: ancha ? 2.9 : 1.9 }, pines: [{ id: 'destino', lat: destino.lat, lng: destino.lng, contenido: <Chincheta>{pais}</Chincheta> }], linea: paradas }
  if (paso.fase === 'dormir') {
    const b = p.bases.find(x => `dormir-${x.id}` === paso.id)!
    return opciones(b, 12.6, ciudades.get(nombreCiudad(b.lugar)) ?? null, o => o.precio === null ? o.titulo : euros(o.precio))
  }
  if (paso.fase === 'planes') {
    const d = p.dias.find(x => x.bloques.some(b => `plan-${b.id}` === paso.id))!, b = d.bloques.find(x => `plan-${x.id}` === paso.id)!
    const cama = p.bases.find(x => x.desde <= d.fecha && d.fecha <= x.hasta)
    return opciones(b, 11.8, cama ? ciudades.get(nombreCiudad(cama.lugar)) ?? null : null, o => o.titulo.length > 26 ? `${o.titulo.slice(0, 25).trim()}…` : o.titulo)
  }
  if (dia) {
    const d = queda.dias.find(x => x.fecha === dia)!
    const sitios = numerar(recorrido(queda, d).tramos).flatMap(t => t.punto && t.n ? [{ n: t.n, titulo: t.bloque.opciones[0].titulo, ...t.punto }] : [])
    if (sitios.length) return { enfoque: { clave: `d-${dia}-${sitios.length}`, puntos: sitios, zoom: 13.2, inclinacion: ancha ? 55 : 40, rumbo: 15 }, pines: sitios.map((x): Pin3D => ({ id: `${dia}-${x.n}`, lat: x.lat, lng: x.lng, z: 20 - x.n, contenido: <Numero title={x.titulo}>{x.n}</Numero> })), linea: sitios }
  }
  if ((paso.id === 'fechas' || paso.id === 'vuelos') && origen) {
    return { enfoque: { clave: 'vuelo', puntos: [origen, destino], zoom: 2.4 }, pines: [{ id: 'origen', lat: origen.lat, lng: origen.lng, contenido: <Chincheta activa={false}>{origen.nombre}</Chincheta> }, { id: 'destino', lat: destino.lat, lng: destino.lng, contenido: <Chincheta>{pais}</Chincheta> }], linea: [origen, destino] }
  }
  return { enfoque: todo, pines: pinesRuta, linea: paradas }
}
