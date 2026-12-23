import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ChevronDown, FastForward, Hourglass, Inbox, Sparkles, TriangleAlert, X } from 'lucide-react'
import { Button, Card, Chip, Empty, IconButton, Menu, Notice, Page, Panel, Spinner, Switch, Textarea } from '@/design'
import { useAdminRequest, useAnswerProposal, useProposal } from '@/lib/queries/admin'
import { cn } from '@/lib/utils'
import type { AdminProposal, AdminRequest } from '@/types/database'
import { textoRespuesta } from '../../../../supabase/functions/_shared/encargo'
import { aplicar, fechaTexto, limpiarMarcas, limpiarPropuesta, obligaARehacer, total, type Accion, type Marcas, type Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import { novedades } from '../../../../supabase/functions/_shared/novedades'
import { avisosNuevos, contexto, recorrido } from '../../../../supabase/functions/_shared/ruta'
import { cuentas, textoDestino } from '../../../../supabase/functions/_shared/tripRequest'
import { TablaSkeleton } from '../piezas'
import { ciudadesDe, nombreCiudad } from './ciudades'
import { Eligiendo, type Marcar, type VerMapa } from './contexto'
import { Descuadres, TodosLosDias, UnDia } from './Dias'
import { BotonMapa, Elegir, Nota } from './Elegir'
import { vistaDe, vistasDe } from './vistas'
import { MisCambios } from './MisCambios'
import { ICONO } from './elecciones'
import { FotoSitio } from './Foto'
import { diferencia, euros, precios, tramo } from './formato'
import { ListaAvisos, Repaso } from './Repaso'
import { Fechas, Rutas } from './Ruta'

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

// El mapa pesa: solo se descarga al abrirlo.
const Mapa = lazy(() => import('./Mapa'))

const FASES = { ruta: 'La ruta', vuelos: 'Transporte', dormir: 'Dormir', planes: 'Planes', dias: 'Día a día', extras: 'Extras', final: 'Repaso' } as const
interface Paso { id: string; fase: keyof typeof FASES; corto: string }

function pasosDe(p: Propuesta, lista: boolean, cambia: boolean): Paso[] {
  const x: Paso[] = []
  if (cambia) x.push({ id: 'novedades', fase: 'ruta', corto: 'Qué ha cambiado' })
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
  const ciudades = useMemo(() => ciudadesDe(p), [p])

  const vistas = useMemo(() => vistasDe(p, m, queda, ciudades), [p, m, queda, ciudades])
  const [mapa, setMapa] = useState<{ vista: string; foco?: string } | null>(null)
  const verMapa: VerMapa = {
    vista: id => vistas.some(v => v.id === id) ? () => setMapa({ vista: id }) : undefined,
    opcion: id => { const v = vistaDe(vistas, id); return v && (() => setMapa({ vista: v.id, foco: id })) },
  }

  const navegar = useNavigate()
  const [params, setParams] = useSearchParams()
  const nov = novedades(p), cambian = new Set(nov.lista.flatMap(x => x.dia ?? []))
  const pasos = pasosDe(p, lista, lista && (nov.lista.length > 0 || !!nov.total))
  const indice = Math.max(0, pasos.findIndex(x => x.id === params.get('paso'))), paso = pasos[indice] as Paso | undefined
  const dia = paso?.id === 'dias' ? p.dias.find(d => d.fecha === params.get('dia')) : undefined
  const ir = (id: string, d?: string | null) => setParams({ paso: id, ...(d && { dia: d }) })
  const primera = useRef(true)
  const donde = `${paso?.id ?? ''}/${dia?.fecha ?? ''}`
  useEffect(() => {
    if (primera.current) { primera.current = false; return }
    window.scrollTo(0, 0)
    document.querySelector<HTMLElement>('[data-paso] h1')?.focus({ preventScroll: true })
  }, [donde])

  const base = paso?.fase === 'dormir' ? p.bases.find(b => `dormir-${b.id}` === paso.id) : undefined
  const deDia = paso?.fase === 'planes' ? p.dias.find(d => d.bloques.some(b => `plan-${b.id}` === paso.id)) : undefined
  const bloque = deDia?.bloques.find(b => `plan-${b.id}` === paso?.id)
  const otra = obligaARehacer(p, m) && <Notice tone="info" title="Esto cambia todos los días" action={<Button variant="outline" size="sm" onClick={() => ir('final')}>Ir al repaso</Button>}>Puedes pedir ya la propuesta nueva, o seguir marcando lo que te guste de esta para que Claude lo tenga en cuenta.</Notice>

  const titular = (t: ReactNode, nota?: ReactNode) => (
    <header className="mb-6">
      <h1 tabIndex={-1} className="font-serif text-[2rem] font-medium leading-[1.08] tracking-tight outline-none lg:text-4xl">{t}</h1>
      {nota && <p className="mt-2 text-[1.0625rem] leading-relaxed text-muted-foreground">{nota}</p>}
    </header>
  )
  const visto = precios(f.lista_at ?? f.updated_at)
  const dePrecios = visto.viejos
    ? <Notice tone="warning" title="Los precios pueden haber cambiado" className="mb-6">{visto.texto} Claude los vuelve a mirar al crear el viaje.</Notice>
    : <p className="mb-6 text-sm text-muted-foreground">{visto.texto} Claude los vuelve a mirar al crear el viaje.</p>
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
            <span className="absolute inset-0 bg-linear-to-t from-black/85 via-black/50 to-transparent" />
            <div className="absolute inset-x-5 bottom-4">
              <p className="text-sm text-white/85">{noches} {noches === 1 ? 'noche' : 'noches'} · {tramo(base.desde, base.hasta)}</p>
              <h1 tabIndex={-1} className="font-serif text-4xl font-medium leading-tight tracking-tight outline-none">¿Dónde dormir en {ciudad}?</h1>
            </div>
          </header>
          {(base.porque || base.lugar !== ciudad) && <p className="mb-6 text-[1.0625rem] leading-relaxed"><span className="font-medium">{base.lugar}.</span> {base.porque}</p>}
          {dePrecios}
          {base.opciones.length > 1 && <BotonMapa vista={paso!.id} className="mb-6">Comparar en el mapa</BotonMapa>}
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
      case 'novedades': return (
        <>
          {titular('Qué ha cambiado', 'La ruta, el transporte, los hoteles y los días, comparados con la propuesta anterior.')}
          {nov.total && <p className="mb-5 flex flex-wrap items-baseline gap-x-3 rounded-2xl bg-card p-4 shadow-card"><span className="text-muted-foreground">El viaje costaba <s>{euros(nov.total.antes)}</s> y ahora</span><span className="font-serif text-2xl font-medium tabular-nums">{euros(nov.total.ahora)}</span><span className={cn('tabular-nums', nov.total.ahora < nov.total.antes ? 'text-success' : 'text-muted-foreground')}>{diferencia(nov.total.ahora - nov.total.antes)}</span></p>}
          <ul className="space-y-3">
            {nov.lista.map((x, i) => (
              <li key={i} className="rounded-2xl bg-card p-4 shadow-card">
                <h2 className="font-medium first-letter:uppercase">{x.titulo}</h2>
                <p className="mt-1 break-words text-[0.9375rem] text-muted-foreground">{x.texto}</p>
                {pasos.some(y => y.id === x.paso) && <Button variant="ghost" size="sm" className="-ml-3 mt-1" onClick={() => ir(x.paso, x.dia)}>Verlo<span className="sr-only">: {x.titulo}</span><ArrowRight aria-hidden="true" /></Button>}
              </li>
            ))}
          </ul>
        </>
      )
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
      case 'ruta': return <>{titular('¿Por dónde vamos?', 'Es lo primero que hay que decidir: lo demás depende de ella.')}<BotonMapa vista="viaje" className="mb-6">Ver la ruta en el mapa</BotonMapa><Rutas p={p} ciudades={ciudades} /><Nota id="paso-ruta" de="la ruta" rotulo="¿Cambiarías algo de la ruta?" abierta ejemplo="P. ej. «una noche menos en Hue y una más en la playa»" />{otra && <div className="mt-6">{otra}</div>}</>
      case 'fechas': return <>{titular('¿Cuándo sale mejor?', 'Lo que costaría el viaje entero en cada fecha.')}<Fechas p={p} /><Nota id="paso-fechas" de="las fechas" rotulo="¿Otras fechas?" abierta ejemplo="P. ej. «mira también a finales de septiembre»" />{otra && <div className="mt-6">{otra}</div>}</>
      case 'vuelos': return (
        <>
          {titular('¿Cómo llegan?')}{dePrecios}
          <div className="space-y-9">{p.transportes.map(t => <section key={t.id}><h2 className="title-section mb-3">{t.titulo}</h2><Elegir e={t} nombre={t.titulo} icono={/vuelo|avi[oó]n/i.test(t.titulo) ? ICONO.vuelo : ICONO.traslado} billete quitable ejemplo="P. ej. «sin escalas de noche», «salir desde Madrid»" /></section>)}</div>
        </>
      )
      case 'dias': return <>{titular('El viaje, día a día', 'Toca un día para ver el recorrido, comentarlo o quitar algo.')}<BotonMapa vista="viaje" className="mb-6">Ver todo en el mapa</BotonMapa><TodosLosDias p={p} cambian={cambian} abrir={x => ir('dias', x)} /></>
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
      default: return <>{titular('Así queda el viaje', p.resumen || 'Repásalo y dile a Claude qué hacer.')}{dePrecios}<Repaso p={p} suma={suma} tope={tope} ir={ir} previa={f.accion} respondida={!!f.accion && guardado === 'si'} texto={a => textoRespuesta(s.id, f.version, p, m, a, s.trip_id)} guardar={a => guardar(m, a)} /></>
    }
  }

  if (!paso) {
    return (
      <Page back={{ to: volver, label: 'La solicitud' }}>
        <Empty icon={Hourglass} title="Claude está empezando la propuesta" description="Irá apareciendo aquí según la prepara. Esto se actualiza solo." />
      </Page>
    )
  }

  const fases = (Object.keys(FASES) as (keyof typeof FASES)[]).map(id => ({ id, suyos: pasos.filter(x => x.fase === id) })).filter(x => x.suyos.length)
  const enFase = pasos.filter(x => x.fase === paso.fase), siguiente = pasos[indice + 1]
  return (
    <Eligiendo.Provider value={{ m, marcar, cerrada, pais, verMapa, nuevas: nov.nuevas }}>
      <div data-paso className="min-h-svh bg-background">
        <header className="bar-glass sticky top-0 z-20 border-b border-border pt-safe">
          <div className="mx-auto max-w-4xl px-4 pb-3 pt-3 sm:px-7">
            <div className="flex items-center gap-3">
              <IconButton label="Volver a la solicitud" onClick={() => navegar(volver)}><X /></IconButton>
              <div className="min-w-0 flex-1">
                <Menu align="start" items={fases.map(x => ({ label: FASES[x.id], hint: x.id === paso.fase ? 'Estás aquí' : x.suyos.length > 1 ? `${x.suyos.length} pasos` : undefined, onSelect: () => ir(x.suyos[0].id) }))} trigger={
                  <button type="button" className="-my-1 flex max-w-full items-center gap-1 py-1 text-left text-sm font-semibold">
                    <span className="sr-only">Ir a otro paso. Ahora: </span><span className="truncate">{FASES[paso.fase]}{enFase.length > 1 && <span className="font-normal text-muted-foreground"> · {enFase.indexOf(paso) + 1} de {enFase.length}</span>}</span><ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  </button>
                } />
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
          </div>
        </header>
          <main key={donde} className="mx-auto max-w-4xl animate-rise overflow-x-clip px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] pt-7 sm:px-7">
            {!lista && <Notice tone="info" icon={Hourglass} title="Claude la está preparando" className="mb-7">Podrás marcar cosas cuando la termine. Esto se actualiza solo.</Notice>}
            {contenido()}
            {indice === 0 && lista && !cerrada && siguiente && <p className="mt-8 text-sm text-muted-foreground">Lo que no toques se queda como lo recomienda Claude. Si te fías, puedes ir directo al repaso.</p>}
            <footer className="mt-10 flex flex-wrap items-center gap-3 border-t border-border pt-6">
              <Button variant="ghost" onClick={() => dia ? ir('dias') : pasos[indice - 1] ? ir(pasos[indice - 1].id) : navegar(volver)}><ArrowLeft aria-hidden="true" />Atrás</Button>
              {lista && siguiente && siguiente.id !== 'final' && <Button variant="ghost" onClick={() => ir('final')}><FastForward aria-hidden="true" />Ir al repaso</Button>}
              {siguiente && <Button variant="primary" size="lg" className="ml-auto h-auto min-h-12 max-w-full whitespace-normal py-2.5" onClick={() => ir(siguiente.id)}><span>Seguir<span className="block text-xs font-normal opacity-85">{siguiente.corto}</span></span><ArrowRight aria-hidden="true" /></Button>}
            </footer>
          </main>
      </div>
      <Panel open={!!mapa} onOpenChange={x => { if (!x) setMapa(null) }} title="En el mapa" size="xl" flush className="h-[94dvh] md:h-auto">
        {mapa && <Suspense fallback={<div className="grid h-full place-items-center"><Spinner /></div>}><Mapa vistas={vistas} vista={mapa.vista} foco={mapa.foco} cambiar={vista => setMapa({ vista })} /></Suspense>}
      </Panel>
    </Eligiendo.Provider>
  )
}
