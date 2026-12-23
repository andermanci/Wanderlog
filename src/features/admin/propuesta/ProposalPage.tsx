import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BedDouble, Check, CloudRain, Footprints, Hourglass, Inbox, Map as MapIcon, Minus, Plus, Send, Sparkles, TriangleAlert } from 'lucide-react'
import { Badge, Button, Card, Chip, Empty, Modal, Notice, Page, Section, Stack, Switch, Textarea } from '@/design'
import { useAdminRequest, useAnswerProposal, useProposal } from '@/lib/queries/admin'
import { cn, formatDate } from '@/lib/utils'
import type { AdminProposal, AdminRequest } from '@/types/database'
import { textoRespuesta } from '../../../../supabase/functions/_shared/encargo'
import { aplicar, cambios, fechaTexto, limpiarMarcas, limpiarPropuesta, obligaARehacer, total, type Accion, type Aviso, type Dia, type Marcas, type Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import { A_PIE, avisosNuevos, contexto, recorrido, type Tramo } from '../../../../supabase/functions/_shared/ruta'
import { cuentas, textoDestino } from '../../../../supabase/functions/_shared/tripRequest'
import { TablaSkeleton } from '../piezas'
import { Elegir, Nota, type Marcar } from './Elegir'
import { diferencia, duracion, euros, tramo } from './formato'
import { MapaDia } from './MapaDia'
import { Responder } from './Responder'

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
  return <Propuesta_ key={f.data.id} s={s.data} f={f.data} back={back} />
}

type Guardado = 'si' | 'guardando' | 'error'

function Propuesta_({ s, f, back }: { s: AdminRequest; f: AdminProposal; back: { to: string; label: string } }) {
  const p = useMemo(() => limpiarPropuesta(f.content), [f.content])
  const [m, setM] = useState<Marcas>(() => limpiarMarcas(f.marcas))
  const [guardado, setGuardado] = useState<Guardado>('si')
  const [respondiendo, setRespondiendo] = useState(false)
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
  const n = cambios(p, m).length, suma = total(p, m), tope = cuentas(s.answers).paraViaje
  const respondida = f.accion && guardado === 'si'

  return (
    <Page
      back={back} width="wide" eyebrow={`Propuesta ${f.version} · ${textoDestino(s.answers)}`} title={p.titulo || 'Propuesta en marcha'}
      subtitle={p.dias.length ? `${tramo(p.dias[0].fecha, p.dias[p.dias.length - 1].fecha)} · ${p.dias.length} días` : undefined}
    >
      <Stack gap="lg">
        <div className="space-y-4">
          {!lista && <Notice tone="info" icon={Hourglass} title="Claude la está preparando">Lleva {p.dias.length} {p.dias.length === 1 ? 'día' : 'días'}. Podrás marcar cosas cuando la termine; esto se actualiza solo.</Notice>}
          {respondida && (
            <Notice tone="success" icon={Check} title={f.accion === 'crear' ? 'Le has dicho que cree el viaje' : 'Le has pedido otra propuesta'}>
              Si cambias algo, tendrás que volver a responder.
            </Notice>
          )}
          {p.resumen && <p className="max-w-3xl whitespace-pre-line text-[1.0625rem] leading-relaxed">{p.resumen}</p>}
          {p.claves.length > 0 && (
            <Card className="max-w-3xl">
              <h2 className="title-card flex items-center gap-2"><Sparkles className="size-4.5 text-accent-foreground" aria-hidden="true" />Lo que ha descubierto</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[0.9375rem] marker:text-muted-foreground">{p.claves.map((c, i) => <li key={i}>{c}</li>)}</ul>
            </Card>
          )}
        </div>

        <fieldset disabled={cerrada} className="min-w-0 space-y-10">
          <legend className="sr-only">Propuesta de viaje</legend>
          <Avisos p={p} />
          {p.rutas.length > 0 && <Rutas p={p} m={m} marcar={marcar} />}
          {p.fechas.length > 0 && <Fechas_ p={p} m={m} marcar={marcar} />}
          {obligaARehacer(p, m) && <Notice tone="info">Con otra ruta u otras fechas cambian todos los días. Puedes seguir marcando lo que te guste de estos: Claude lo tendrá en cuenta al rehacerla.</Notice>}

          {p.transportes.length > 0 && (
            <Section title="Vuelos y transporte" description="Precios del día en que los miró. Claude los vuelve a comprobar al crear el viaje.">
              <div className={cn('grid gap-4', p.transportes.length > 1 && 'lg:grid-cols-2')}>
                {p.transportes.map(t => <Card key={t.id}><h3 className="title-card mb-3">{t.titulo}</h3><Elegir e={t} nombre={t.titulo} m={m} marcar={marcar} quitable /></Card>)}
              </div>
            </Section>
          )}
          {p.bases.length > 0 && (
            <Section title="Dónde dormir">
              <div className={cn('grid gap-4', p.bases.length > 1 && 'lg:grid-cols-2')}>
                {p.bases.map(b => (
                  <Card key={b.id}>
                    <h3 className="title-card">{b.lugar}</h3>
                    <p className="text-sm text-muted-foreground">{tramo(b.desde, b.hasta)}</p>
                    {b.porque && <p className="mt-1 text-sm">{b.porque}</p>}
                    <div className="mt-3"><Elegir e={b} nombre={`alojamiento en ${b.lugar}`} m={m} marcar={marcar} /></div>
                  </Card>
                ))}
              </div>
            </Section>
          )}

          {p.dias.length > 0 && <Dias p={p} queda={queda} nuevos={nuevos} m={m} marcar={marcar} />}

          {p.ajustes.length > 0 && (
            <Section title="Ideas para mejorarlo" description="Activa las que te gusten.">
              <Card pad="none" className="divide-y divide-border">
                {p.ajustes.map(a => (
                  <label key={a.id} className="flex cursor-pointer items-start justify-between gap-4 p-4">
                    <span className="min-w-0"><span className="block font-medium">{a.titulo}{a.diferencia ? <span className="ml-2 text-sm font-normal tabular-nums text-muted-foreground">{diferencia(a.diferencia)}</span> : null}</span><span className="block text-sm text-muted-foreground">{a.detalle}</span></span>
                    <Switch checked={m.ajustes.includes(a.id)} aria-label={a.titulo} disabled={cerrada} onCheckedChange={v => marcar(x => ({ ajustes: v ? [...x.ajustes, a.id] : x.ajustes.filter(i => i !== a.id) }))} />
                  </label>
                ))}
              </Card>
            </Section>
          )}

          {p.dinero.length > 0 && <Dinero p={p} suma={suma} tope={tope} />}

          {p.preguntas.length > 0 && (
            <Section title="Claude te pregunta">
              <div className="space-y-3">
                {p.preguntas.map(q => {
                  const r = m.preguntas[q.id] ?? '', poner = (t: string) => marcar(x => ({ preguntas: { ...x.preguntas, [q.id]: t } }))
                  return (
                    <Card key={q.id} className="space-y-3">
                      <p className="font-medium">{q.pregunta}</p>
                      {q.opciones.length > 0 && <div className="flex flex-wrap gap-2">{q.opciones.map(o => <Chip key={o} selected={r === o} disabled={cerrada} onClick={() => poner(r === o ? '' : o)}>{o}</Chip>)}</div>}
                      <Textarea rows={2} maxLength={1000} aria-label={`Respuesta a: ${q.pregunta}`} placeholder={q.opciones.length ? 'O escríbelo tú' : 'Tu respuesta'} value={q.opciones.includes(r) ? '' : r} onChange={e => poner(e.target.value)} />
                    </Card>
                  )
                })}
              </div>
            </Section>
          )}

          <Section title="Algo más para Claude">
            <Textarea aria-label="Algo más para Claude" rows={4} maxLength={5000} value={m.general} placeholder="Lo que quieras cambiar del viaje en general" onChange={e => { const general = e.target.value; marcar(() => ({ general })) }} />
          </Section>
        </fieldset>

        <Fondo p={p} />
      </Stack>

      {!cerrada && (
        <div className="bar-glass sticky bottom-0 z-20 -mx-4 mt-10 border-t border-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:mx-0 md:rounded-t-2xl md:border-x md:px-6">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 text-sm">
              <p className={cn('font-semibold tabular-nums', tope !== null && suma > tope && 'text-destructive')}>{euros(suma)}{tope !== null && <span className="font-normal text-muted-foreground"> de {euros(tope)}</span>}</p>
              <p className="text-muted-foreground" aria-live="polite">
                {n === 0 ? 'Sin cambios' : n === 1 ? '1 cambio' : `${n} cambios`}
                {guardado === 'guardando' ? ' · guardando…' : guardado === 'error' ? '' : n > 0 ? ' · guardado' : ''}
                {guardado === 'error' && <button type="button" className="ml-1 font-medium text-destructive underline" onClick={() => guardar(m).catch(() => {})}>Sin guardar. Reintentar</button>}
              </p>
            </div>
            <Button variant="primary" className="shrink-0" onClick={() => setRespondiendo(true)}><Send aria-hidden="true" />{respondida ? 'Volver a copiar' : 'Responder a Claude'}</Button>
          </div>
        </div>
      )}
      {respondiendo && (
        <Responder open onOpenChange={setRespondiendo} p={p} m={m} previa={f.accion}
          texto={a => textoRespuesta(s.id, f.version, p, m, a, s.trip_id)} guardar={a => guardar(m, a)} />
      )}
    </Page>
  )
}

const ListaAvisos = ({ xs }: { xs: Aviso[] }) => <ul className="mt-2 list-disc space-y-1 pl-5">{xs.map((a, i) => <li key={i}>{a.fecha && <span className="font-medium">{formatDate(a.fecha, 'EEE d')}: </span>}{a.texto}</li>)}</ul>

function Avisos({ p }: { p: Propuesta }) {
  const graves = p.avisos.filter(a => a.nivel === 'grave'), leves = p.avisos.filter(a => a.nivel === 'leve')
  if (!p.avisos.length && !p.motivo_avisos) return null
  return (
    <div className="space-y-3">
      {graves.length > 0 && (
        <Notice tone="warning" icon={TriangleAlert} title={graves.length === 1 ? 'Hay algo que no cuadra' : `Hay ${graves.length} cosas que no cuadran`}>
          <ListaAvisos xs={graves} />
          {p.motivo_avisos && <p className="mt-3"><span className="font-medium">Claude lo explica así: </span>{p.motivo_avisos}</p>}
        </Notice>
      )}
      {leves.length > 0 && <Plegable titulo={`Detalles que conviene mirar (${leves.length})`}><ListaAvisos xs={leves} /></Plegable>}
    </div>
  )
}

function Plegable({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className="rounded-2xl border border-border bg-card px-4 text-sm open:pb-4">
      <summary className="flex min-h-12 cursor-pointer items-center font-medium">{titulo}</summary>
      {children}
    </details>
  )
}

function Rutas({ p, m, marcar }: { p: Propuesta; m: Marcas; marcar: Marcar }) {
  const actual = m.ruta ?? p.rutas[0].id
  return (
    <Section title="La ruta" description={p.rutas.length > 1 ? 'Es lo primero que hay que decidir: lo demás depende de ella.' : undefined}>
      <div role="radiogroup" aria-label="Ruta" className={cn('grid gap-4', p.rutas.length > 1 && 'md:grid-cols-2', p.rutas.length > 2 && 'lg:grid-cols-3')}>
        {p.rutas.map((r, i) => (
          <label key={r.id} className={cn('flex cursor-pointer flex-col rounded-2xl border bg-card p-5 shadow-card transition-colors has-focus-visible:outline-2 has-focus-visible:outline-ring', actual === r.id ? 'border-primary ring-1 ring-primary' : 'border-border hover:border-border-strong')}>
            <span className="flex items-start gap-3">
              <input type="radio" name="ruta" checked={actual === r.id} onChange={() => marcar(() => ({ ruta: i ? r.id : null }))} className="mt-1 size-5 shrink-0 accent-primary focus-visible:outline-none" />
              <span className="min-w-0">{i === 0 && <span className="eyebrow block">Recomendada</span>}<span className="title-card block">{r.nombre}</span></span>
            </span>
            <span className="mt-2 block text-sm text-muted-foreground">{r.resumen}</span>
            {r.noches.length > 0 && <span className="mt-3 flex flex-wrap gap-1.5">{r.noches.map((x, k) => <Badge key={k} tone="neutral" icon={BedDouble}>{x.lugar} · {x.noches}</Badge>)}</span>}
            <span className="mt-3 block space-y-1 text-sm">
              {r.a_favor.map((t, k) => <span key={k} className="flex gap-2"><Plus className="mt-0.5 size-4 shrink-0 text-success" aria-label="A favor:" />{t}</span>)}
              {r.en_contra.map((t, k) => <span key={k} className="flex gap-2 text-muted-foreground"><Minus className="mt-0.5 size-4 shrink-0" aria-label="En contra:" />{t}</span>)}
            </span>
            {r.coste !== null && <span className="mt-auto block pt-4 font-semibold tabular-nums">{euros(r.coste)}</span>}
          </label>
        ))}
      </div>
    </Section>
  )
}

function Fechas_({ p, m, marcar }: { p: Propuesta; m: Marcas; marcar: Marcar }) {
  const base = p.fechas[0], actual = m.fechas ?? base.id
  const costes = p.fechas.map(f => f.coste).filter((c): c is number => c !== null), barato = costes.length > 1 ? Math.min(...costes) : null
  return (
    <Section title="Las fechas" description="Lo que costaría todo el viaje en cada una.">
      <Card pad="none" role="radiogroup" aria-label="Fechas" className="divide-y divide-border overflow-hidden">
        {p.fechas.map((f, i) => (
          <label key={f.id} className={cn('flex cursor-pointer gap-3 p-4 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ring', actual === f.id && 'bg-primary-soft/40')}>
            <input type="radio" name="fechas" checked={actual === f.id} onChange={() => marcar(() => ({ fechas: i ? f.id : null }))} className="mt-0.5 size-5 shrink-0 accent-primary focus-visible:outline-none" />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-medium">{tramo(f.desde, f.hasta)}</span>
                {i === 0 && <Badge tone="primary">Recomendada</Badge>}
                {f.coste !== null && f.coste === barato && <Badge tone="success">La más barata</Badge>}
              </span>
              {f.nota && <span className="mt-0.5 block text-sm text-muted-foreground">{f.nota}</span>}
            </span>
            <span className="shrink-0 text-right tabular-nums">
              <span className="block font-semibold">{f.coste === null ? 'Sin precio' : euros(f.coste)}</span>
              {i > 0 && f.coste !== null && base.coste !== null && f.coste !== base.coste && <span className="block text-sm text-muted-foreground">{diferencia(f.coste - base.coste)}</span>}
            </span>
          </label>
        ))}
      </Card>
    </Section>
  )
}

const enCasa = (p: Propuesta, f: string) => { const o = p.bases.find(b => b.desde <= f && f < b.hasta)?.opciones[0] ?? p.bases.find(b => b.hasta === f)?.opciones[0]; return o && o.lat !== null && o.lng !== null ? { lat: o.lat, lng: o.lng } : null }

function Dias({ p, queda, nuevos, m, marcar }: { p: Propuesta; queda: Propuesta; nuevos: Aviso[]; m: Marcas; marcar: Marcar }) {
  const [activo, setActivo] = useState(p.dias[0].fecha)
  const [mapa, setMapa] = useState<string | null>(null)
  const ancha = useAncha()
  const caja = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // El día que cruza el tercio de arriba de la pantalla es el que enseña el mapa.
    const o = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) setActivo((e.target as HTMLElement).dataset.dia!) }, { rootMargin: '-30% 0px -69% 0px' })
    caja.current?.querySelectorAll('[data-dia]').forEach(e => o.observe(e))
    return () => o.disconnect()
  }, [p.dias.length])
  const recorridos = useMemo(() => new Map(queda.dias.map(d => [d.fecha, recorrido(queda, d)])), [queda])
  const pintar = (f: string) => (
    <MapaDia cama={enCasa(queda, f)} paradas={numerar(recorridos.get(f)?.tramos ?? []).flatMap(t => t.punto ? [{ n: t.n, titulo: t.bloque.opciones[0].titulo, punto: t.punto }] : [])} />
  )
  const ir = (f: string) => document.getElementById(`dia-${f}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  const dia = p.dias.find(d => d.fecha === (ancha ? activo : mapa))
  const chips = (
    <nav aria-label="Días" className="flex flex-wrap gap-1.5">
      {p.dias.map((d, i) => (
        <button key={d.fecha} type="button" onClick={() => ir(d.fecha)} aria-label={`Día ${i + 1}, ${fechaTexto(d.fecha)}`} aria-current={ancha && activo === d.fecha ? 'true' : undefined}
          className={cn('grid h-9 min-w-9 place-items-center rounded-full px-2 text-sm font-medium tabular-nums transition-colors', ancha && activo === d.fecha ? 'bg-primary text-primary-foreground' : 'bg-secondary hover:bg-border')}>{i + 1}</button>
      ))}
    </nav>
  )
  return (
    <Section title="Día a día" description="Donde hay varias opciones, elige la que prefieras. Lo que no toques se queda como está.">
      {!ancha && chips}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div ref={caja} className="min-w-0 space-y-5">
          {p.dias.map((d, i) => (
            <DiaCard key={d.fecha} d={d} n={i + 1} tramos={recorridos.get(d.fecha)?.tramos ?? []} aPie={recorridos.get(d.fecha)?.aPie ?? 0}
              avisos={nuevos.filter(a => a.fecha === d.fecha)} m={m} marcar={marcar} verMapa={ancha ? undefined : () => setMapa(d.fecha)} />
          ))}
        </div>
        {ancha && dia && (
          <aside aria-label="Mapa del día" className="sticky top-32 h-fit space-y-3">
            <div className="h-88 overflow-hidden rounded-2xl border border-border shadow-card">{pintar(dia.fecha)}</div>
            <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground first-letter:uppercase inline-block">{fechaTexto(dia.fecha)}</span> · {dia.zona}</p>
            {chips}
          </aside>
        )}
      </div>
      {!ancha && dia && (
        <Modal open onOpenChange={v => { if (!v) setMapa(null) }} title={dia.titulo || dia.zona} description={fechaTexto(dia.fecha)} size="lg">
          <div className="h-[60dvh] overflow-hidden rounded-xl">{pintar(dia.fecha)}</div>
        </Modal>
      )}
    </Section>
  )
}

/** Los traslados y vuelos no llevan número: no son una parada. */
const numerar = (ts: Tramo[]) => { let n = 0; return ts.map(t => ({ ...t, n: t.bloque.tipo === 'traslado' || t.bloque.tipo === 'vuelo' ? 0 : ++n })).map(t => t.n ? t : { ...t, punto: null }) }

function useAncha() {
  const [v, setV] = useState(() => matchMedia('(min-width: 1024px)').matches)
  useEffect(() => { const q = matchMedia('(min-width: 1024px)'), f = () => setV(q.matches); q.addEventListener('change', f); return () => q.removeEventListener('change', f) }, [])
  return v
}

function DiaCard({ d, n, tramos, aPie, avisos, m, marcar, verMapa }: { d: Dia; n: number; tramos: Tramo[]; aPie: number; avisos: Aviso[]; m: Marcas; marcar: Marcar; verMapa?: () => void }) {
  const con = new Map(numerar(tramos).map(t => [t.bloque.id, t]))
  return (
    <Card id={`dia-${d.fecha}`} data-dia={d.fecha} className="scroll-mt-32">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">Día {n} · {fechaTexto(d.fecha)}</p>
          <h3 className="title-section mt-0.5">{d.titulo || d.zona}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            {d.titulo && d.zona && <span>{d.zona}</span>}
            {aPie >= 0.5 && <span className="inline-flex items-center gap-1"><Footprints className="size-4" aria-hidden="true" />{aPie.toFixed(1).replace('.', ',')} km andando</span>}
          </p>
        </div>
        {verMapa && <Button variant="outline" size="sm" className="shrink-0" onClick={verMapa}><MapIcon aria-hidden="true" />Mapa</Button>}
      </header>
      {d.resumen && <p className="mt-3 whitespace-pre-line text-[0.9375rem]">{d.resumen}</p>}
      {avisos.length > 0 && (
        <Notice tone="warning" icon={TriangleAlert} title="Con lo que has elegido" className="mt-4">
          <ul className="space-y-1">{avisos.map((a, i) => <li key={i}>{a.texto}</li>)}</ul>
          <p className="mt-1">Puedes dejarlo así: Claude reajustará el día.</p>
        </Notice>
      )}
      <ol className="mt-5">
        {d.bloques.map(b => {
          const t = con.get(b.id)
          return (
            <li key={b.id} className="not-first:mt-1">
              {t && t.minutos !== null && t.minutos > 0 && <p className="py-2 pl-10 text-xs text-muted-foreground">↓ {duracion(t.minutos)}{t.bloque.modo ? ` · ${t.bloque.modo}` : t.km === null ? '' : t.km <= A_PIE ? ' a pie' : ' en transporte'}{t.bloque.traslado === null ? ' (aprox.)' : ''}</p>}
              <div className="flex gap-3">
                <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold tabular-nums', t?.n ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground')} aria-hidden="true">{t?.n || '·'}</span>
                <div className="min-w-0 flex-1 pb-3">
                  {(b.hora || b.minutos) && <p className="mb-1 pt-1 text-sm font-medium tabular-nums text-muted-foreground">{[b.hora, b.minutos ? duracion(b.minutos) : '', b.fija ? 'hora fija' : ''].filter(Boolean).join(' · ')}</p>}
                  <Elegir e={b} nombre={b.opciones[0].titulo} m={m} marcar={marcar} quitable />
                </div>
              </div>
            </li>
          )
        })}
      </ol>
      {d.plan_b && <p className="mt-2 flex gap-2 rounded-xl bg-sunken p-3 text-sm"><CloudRain className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" /><span><span className="font-medium">Plan B: </span>{d.plan_b}</span></p>}
      <div className="mt-3 border-t border-border pt-2"><Nota id={d.fecha} de={`el ${fechaTexto(d.fecha)}, el día entero`} rotulo="Comentar el día entero" m={m} marcar={marcar} /></div>
    </Card>
  )
}

function Dinero({ p, suma, tope }: { p: Propuesta; suma: number; tope: number | null }) {
  const base = p.dinero.reduce((s, d) => s + d.importe, 0), dif = suma - Math.round(base)
  return (
    <Section title="Las cuentas" description="De la opción recomendada, para todo el grupo y sin vuestra tarifa.">
      <Card className="max-w-2xl">
        <dl className="space-y-2.5 text-[0.9375rem]">
          {p.dinero.map((d, i) => <div key={i} className="flex justify-between gap-4"><dt className="min-w-0">{d.concepto}{!d.real && <span className="ml-1.5 text-sm text-muted-foreground">estimado</span>}</dt><dd className="shrink-0 tabular-nums">{euros(d.importe)}</dd></div>)}
          {dif !== 0 && <div className="flex justify-between gap-4 text-accent-foreground"><dt>Con lo que has elegido</dt><dd className="tabular-nums">{diferencia(dif)}</dd></div>}
          <div className="flex justify-between gap-4 border-t border-border pt-3 font-semibold"><dt>Total</dt><dd className="tabular-nums">{euros(suma)}</dd></div>
        </dl>
        {tope !== null && (suma > tope
          ? <Notice tone="danger" className="mt-4">Se pasa {euros(suma - tope)} de los {euros(tope)} que tienen para el viaje.</Notice>
          : <p className="mt-3 text-sm text-muted-foreground">Sobran {euros(tope - suma)} de los {euros(tope)} que tienen para el viaje.</p>)}
      </Card>
    </Section>
  )
}

function Fondo({ p }: { p: Propuesta }) {
  if (!p.dudas.length && !p.fuentes.length) return null
  return (
    <div className="space-y-3">
      {p.dudas.length > 0 && <Notice tone="neutral" title="Lo que no ha podido confirmar"><ul className="mt-1 list-disc space-y-1 pl-5">{p.dudas.map((d, i) => <li key={i}>{d}</li>)}</ul></Notice>}
      {p.fuentes.length > 0 && (
        <Plegable titulo={`De dónde lo ha sacado (${p.fuentes.length})`}>
          <ul className="space-y-2">{p.fuentes.map((f, i) => <li key={i} className="break-words"><a href={f.url} target="_blank" rel="noreferrer" className="font-medium text-accent-foreground hover:underline">{f.titulo}</a>{f.para && <span className="block text-muted-foreground">{f.para}</span>}</li>)}</ul>
        </Plegable>
      )}
    </div>
  )
}
