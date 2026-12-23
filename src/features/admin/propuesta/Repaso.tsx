import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Check, Copy, Pencil, RefreshCw, Send, Sparkles } from 'lucide-react'
import { Button, Card, Notice, Textarea } from '@/design'
import { cn, formatDate } from '@/lib/utils'
import { cambios, elegida, obligaARehacer, type Accion, type Aviso, type Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import { nombreCiudad } from './ciudades'
import { useEligiendo } from './contexto'
import { ICONO, sitioDe } from './elecciones'
import { Galeria } from './Foto'
import { diferencia, euros, tramo } from './formato'

function Plegable({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <details className="rounded-2xl border border-border bg-card px-4 text-sm open:pb-4">
      <summary className="flex min-h-12 cursor-pointer items-center font-medium">{titulo}</summary>
      {children}
    </details>
  )
}
const FUENTE = { blog: 'Blog de viajeros', agencia: 'Agencia de viajes', opiniones: 'Opiniones de viajeros', oficial: 'Web oficial' }
const ORDEN_FUENTES = ['blog', 'opiniones', 'agencia', 'oficial', 'otra', null] as const

export const ListaAvisos = ({ xs }: { xs: Aviso[] }) => <ul className="mt-2 list-disc space-y-1 pl-5">{xs.map((a, i) => <li key={i}>{a.fecha && <span className="font-medium">{formatDate(a.fecha, 'EEE d')}: </span>}{a.texto}</li>)}</ul>

/** El final: cómo queda, cuánto cuesta y qué tiene que hacer Claude. */
export function Repaso({ p, suma, tope, ir, previa = null, respondida, texto, guardar }: {
  p: Propuesta; suma: number; tope: number | null; ir: (paso: string) => void; previa?: Accion | null; respondida: boolean
  /** Lo que se copia para Claude. El cliente no copia nada: lo envía. */
  texto?: (a: Accion) => string; guardar: (a: Accion) => Promise<unknown>
}) {
  const { m, marcar, cerrada, cliente, pais } = useEligiendo()
  const forzada = obligaARehacer(p, m), lista = cambios(p, m), sinResponder = p.preguntas.filter(q => !m.preguntas[q.id]?.trim()).length
  const [elige, setElige] = useState<Accion>(previa ?? 'crear'), [enviando, setEnviando] = useState(false)
  const accion = forzada ? 'rehacer' : elige
  const ruta = p.rutas.find(r => r.id === m.ruta) ?? p.rutas[0], fechas = p.fechas.find(f => f.id === m.fechas) ?? p.fechas[0]
  const cuentas = p.dinero.reduce((s, d) => s + d.importe, 0), dif = suma - Math.round(cuentas), leves = p.avisos.filter(a => a.nivel === 'leve')

  async function enviar() {
    setEnviando(true)
    try { await guardar(accion); window.scrollTo(0, 0) } catch (e) { toast.error((e as { message?: string } | null)?.message || 'No se ha podido enviar. Inténtalo otra vez.') } finally { setEnviando(false) }
  }
  async function responder() {
    if (!texto) return
    setEnviando(true)
    // Se copia antes de guardar: tras una espera, Safari ya no deja.
    const copiado = await navigator.clipboard.writeText(texto(accion)).then(() => true, () => false)
    try {
      await guardar(accion)
      if (copiado) toast.success('Respuesta copiada. Pégala en Claude.')
      else toast.success('Respuesta guardada. No se ha podido copiar: dile a Claude que lea tu respuesta a la propuesta.')
    } catch (e) {
      toast.error((e as { message?: string } | null)?.message || 'No se ha podido guardar la respuesta')
    } finally { setEnviando(false) }
  }
  const linea = (rotulo: string, valor: ReactNode, paso: string | null) => (
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0"><dt className="text-sm text-muted-foreground">{rotulo}</dt><dd className="break-words font-medium">{valor}</dd></div>
      {paso && !cerrada && <Button variant="ghost" size="sm" className="shrink-0" onClick={() => ir(paso)}><Pencil aria-hidden="true" />Cambiar<span className="sr-only"> {rotulo.toLowerCase()}</span></Button>}
    </div>
  )
  const acciones = [
    { v: 'crear' as const, i: Sparkles, t: 'Crear el viaje', d: 'Claude aplica lo marcado y lo pasa al plan, con sus reservas, guía y audioguías.' },
    { v: 'rehacer' as const, i: RefreshCw, t: 'Pedir otra propuesta', d: 'Claude la rehace con lo marcado y la vuelves a ver aquí antes de crear nada.' },
  ]
  return (
    <div className="space-y-8">
      {respondida && cliente && <Notice tone="success" icon={Check} title="Nos ha llegado tu respuesta">La miramos y te escribimos con el siguiente paso. Si cambias algo aquí, acuérdate de enviarla otra vez.</Notice>}
      {respondida && !cliente && <Notice tone="success" icon={Check} title={previa === 'crear' ? 'Le has dicho que cree el viaje' : 'Le has pedido otra propuesta'}>Pega la respuesta en el chat de Claude. Si cambias algo aquí, tendrás que volver a copiarla.</Notice>}
      {p.bases.length > 0 && !forzada && (
        <ul className="no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0" aria-label="Alojamientos elegidos">
          {p.bases.map(b => {
            const o = elegida(b, m)!
            return (
              <li key={b.id} className="w-40 shrink-0 snap-start">
                <button type="button" className="block w-full text-left" onClick={() => ir(`dormir-${b.id}`)}>
                  <Galeria fotos={o.fotos.slice(0, 1)} sitio={sitioDe(o, `${nombreCiudad(b.lugar)}, ${pais}`)} icono={ICONO.hotel} nombre={o.titulo} className="h-28 rounded-xl" />
                  <span className="mt-2 block text-xs text-muted-foreground">{nombreCiudad(b.lugar)}</span>
                  <span className="line-clamp-2 block text-sm font-medium leading-snug">{o.titulo}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <Card>
        <dl className="-my-3 divide-y divide-border">
          {ruta && linea('Ruta', ruta.nombre, p.rutas.length > 1 ? 'ruta' : null)}
          {fechas && linea('Fechas', tramo(fechas.desde, fechas.hasta), p.fechas.length > 1 ? 'fechas' : null)}
          {p.transportes.map(t => <div key={t.id}>{linea(t.titulo, elegida(t, m)?.titulo ?? 'Quitado', 'vuelos')}</div>)}
        </dl>
      </Card>
      <section>
        <h2 className="title-section">{!lista.length ? 'Aceptas todo lo recomendado' : cliente ? 'Lo que nos vas a decir' : 'Lo que le vas a decir a Claude'}</h2>
        {lista.length > 0 && <ul className="mt-3 space-y-2 break-words text-[0.9375rem]">{lista.map((c, i) => <li key={i} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-accent-foreground" aria-hidden="true" /><span className="min-w-0">{c}</span></li>)}</ul>}
        <label htmlFor="general" className="mb-2 mt-5 block font-medium">¿Algo más, del viaje entero?</label>
        <Textarea id="general" disabled={cerrada} rows={3} maxLength={5000} value={m.general} placeholder="Lo que quieras cambiar del viaje en general" onChange={e => { const general = e.target.value; marcar(() => ({ general })) }} />
      </section>
      {p.dinero.length > 0 && (
        <section>
          <h2 className="title-section mb-3">Las cuentas</h2>
          <Card>
            <dl className="space-y-3 text-[0.9375rem]">
              {p.dinero.map((d, i) => (
                <div key={i}>
                  <div className="flex justify-between gap-4"><dt className="min-w-0">{d.concepto}{!d.real && <span className="ml-1.5 text-sm text-muted-foreground">estimado</span>}</dt><dd className="shrink-0 tabular-nums">{euros(d.importe)}</dd></div>
                  <span className="mt-1 block h-1 rounded-full bg-secondary" aria-hidden="true"><span className="block h-full rounded-full bg-primary/60" style={{ width: `${cuentas ? 100 * d.importe / cuentas : 0}%` }} /></span>
                </div>
              ))}
              {dif !== 0 && <div className="flex justify-between gap-4 text-accent-foreground"><dt>Con lo que has elegido</dt><dd className="tabular-nums">{diferencia(dif)}</dd></div>}
              <div className="flex items-baseline justify-between gap-4 border-t border-border pt-3 font-semibold"><dt>{cliente ? 'Total del viaje, sin nuestra tarifa' : 'Total, sin vuestra tarifa'}</dt><dd className="font-serif text-2xl font-medium tabular-nums">{euros(suma)}</dd></div>
            </dl>
            {tope !== null && (suma > tope
              ? <Notice tone="danger" className="mt-4">Se pasa {euros(suma - tope)} de los {euros(tope)} que tienen para el viaje.</Notice>
              : <p className="mt-3 text-sm text-muted-foreground">Sobran {euros(tope - suma)} de los {euros(tope)} que tienen para el viaje.</p>)}
          </Card>
          {forzada && <p className="mt-2 text-sm text-muted-foreground">Son las cuentas de la ruta y las fechas recomendadas. Las de tu elección llegarán con la propuesta nueva.</p>}
        </section>
      )}
      {!cliente && (leves.length > 0 || p.dudas.length > 0 || p.fuentes.length > 0) && (
        <section className="space-y-3">
          <h2 className="title-section">Solo para vosotros</h2>
          {p.dudas.length > 0 && <Plegable titulo={`Lo que no ha podido confirmar (${p.dudas.length})`}><ul className="list-disc space-y-1.5 pl-5">{p.dudas.map((d, i) => <li key={i}>{d}</li>)}</ul></Plegable>}
          {leves.length > 0 && <Plegable titulo={`Detalles que conviene mirar (${leves.length})`}><ListaAvisos xs={leves} />{p.motivo_avisos && <p className="mt-3"><span className="font-medium">Claude lo explica así: </span>{p.motivo_avisos}</p>}</Plegable>}
          {p.fuentes.length > 0 && <Plegable titulo={`De dónde lo ha sacado (${p.fuentes.length})`}><ul className="space-y-2">{ORDEN_FUENTES.flatMap(t => p.fuentes.filter(f => f.tipo === t)).map((f, i) => <li key={i} className="break-words">{f.tipo && f.tipo !== 'otra' && <span className="block text-sm text-muted-foreground">{FUENTE[f.tipo]}</span>}<a href={f.url} target="_blank" rel="noreferrer" className="font-medium text-accent-foreground hover:underline">{f.titulo}</a>{f.para && <span className="block text-muted-foreground">{f.para}</span>}</li>)}</ul></Plegable>}
        </section>
      )}
      {!cerrada && cliente && !respondida && (
        <section className="space-y-4">
          {forzada && <Notice tone="info">Has elegido otra ruta u otras fechas. Con tu respuesta te preparamos una propuesta nueva.</Notice>}
          {sinResponder > 0 && <Notice tone="info" action={<Button variant="outline" size="sm" onClick={() => ir('preguntas')}>Contestar</Button>}>{sinResponder === 1 ? 'Queda una pregunta sin contestar.' : `Quedan ${sinResponder} preguntas sin contestar.`} Puedes dejarlas así.</Notice>}
          <Button variant="primary" size="lg" block loading={enviando} onClick={enviar}><Send aria-hidden="true" />Enviar mi respuesta</Button>
          <p className="text-center text-sm text-muted-foreground">No reservas ni pagas nada: solo nos dices qué prefieres.</p>
        </section>
      )}
      {!cerrada && !cliente && (
        <section className="space-y-4">
          <fieldset>
            <legend className="title-section mb-3">¿Qué hace ahora Claude?</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {acciones.map(({ v, i: Icono, t, d }) => {
                const no = forzada && v === 'crear'
                return (
                  <label key={v} className={cn('rounded-2xl border-2 bg-card p-4 shadow-card transition-colors has-focus-visible:outline-2 has-focus-visible:outline-ring', no ? 'opacity-50' : 'cursor-pointer', accion === v ? 'border-primary' : 'border-transparent')}>
                    <input type="radio" name="accion" checked={accion === v} disabled={no} onChange={() => setElige(v)} className="sr-only" />
                    <span className="mb-3 grid size-11 place-items-center rounded-full bg-primary-soft text-accent-foreground"><Icono className="size-5" aria-hidden="true" /></span>
                    <span className="block font-serif text-lg font-medium">{t}</span><span className="block text-sm text-muted-foreground">{d}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
          {forzada && <Notice tone="info">Has elegido otra ruta u otras fechas, y eso cambia todos los días. Claude tiene que rehacerla antes de crear el viaje.</Notice>}
          {sinResponder > 0 && <Notice tone="warning" action={<Button variant="outline" size="sm" onClick={() => ir('preguntas')}>Contestar</Button>}>{sinResponder === 1 ? 'Queda una pregunta de Claude sin contestar.' : `Quedan ${sinResponder} preguntas de Claude sin contestar.`} Si las dejas, decidirá Claude.</Notice>}
          <Button variant="primary" size="lg" block loading={enviando} onClick={responder}><Copy aria-hidden="true" />Copiar la respuesta para Claude</Button>
          <p className="text-center text-sm text-muted-foreground">Queda guardada. En su chat también basta con decirle «lee mi respuesta a la propuesta».</p>
        </section>
      )}
    </div>
  )
}
