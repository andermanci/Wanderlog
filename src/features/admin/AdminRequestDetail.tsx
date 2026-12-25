import { useState, type ReactNode } from 'react'
import { format } from 'date-fns'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, CalendarClock, Check, Compass, Copy, ExternalLink, HeartPulse, Inbox, ListChecks, Mail, MailWarning, MessageSquareText, Phone, Send, Trash2, X, type LucideIcon } from 'lucide-react'
import { Badge, Button, Card, Confirm, Empty, Field, Notice, Page, Section, Select, Textarea } from '@/design'
import { useAdminRequest, useDeal, useDeleteRequest, useProposal, useUpdateRequest } from '@/lib/queries/admin'
import { useShareTrip } from '@/lib/queries/sharing'
import { useTrips } from '@/lib/queries/trips'
import { useAuthStore } from '@/store/authStore'
import { cn, formatDate } from '@/lib/utils'
import type { AdminRequest } from '@/types/database'
import { bloques, resumenGrupo, textoDestino, textoPresupuesto } from '../../../supabase/functions/_shared/tripRequest'
import { textoParaClaude } from '../../../supabase/functions/_shared/encargo'
import { Coincide } from './AdminCalendario'
import { AudiosPendientes } from './AudiosPendientes'
import { Avance } from './Avance'
import { Cobro } from './Cobro'
import { EscribirCliente } from './EscribirCliente'
import { MensajeCliente } from './MensajeCliente'
import { MensajePago } from './MensajePago'
import { correoA, mensajeDescartar, mensajeOpinion } from './mensajes'
import { PidioYa } from './PidioYa'
import { PreciosReservas } from './PreciosReservas'
import { TablaSkeleton } from './piezas'
import { Rondas } from './Rondas'
import { Videollamada } from './Videollamada'
import { VuestroTiempo } from './VuestroTiempo'
import { EnlaceCliente } from './propuesta/EnlaceCliente'
import { FotoSitio } from './propuesta/Foto'
import { euros } from './propuesta/formato'
import { cobro, ESTADOS, esperaHasta, fechasCortas, finDe, fotoDestino, nochesDe } from './solicitudes'

const VOLVER = { to: '/admin/solicitudes', label: 'Solicitudes' }

export function AdminRequestDetailPage() {
  const { requestId } = useParams<{ requestId: string }>()
  const { data: s, isLoading, isError, refetch } = useAdminRequest(requestId)

  if (isLoading) return <Page back={VOLVER} width="wide"><TablaSkeleton /></Page>
  if (isError) {
    return (
      <Page back={VOLVER} width="wide">
        <Notice tone="danger" title="No se ha podido cargar la solicitud" action={<Button variant="outline" size="sm" onClick={() => refetch()}>Reintentar</Button>} />
      </Page>
    )
  }
  if (!s) {
    return (
      <Page back={VOLVER} width="wide">
        <Empty icon={Inbox} title="Esta solicitud ya no está" description="Se habrá borrado, o han pasado 12 meses desde el último cambio.">
          <Button asChild variant="outline"><Link to="/admin/solicitudes">Ver las demás</Link></Button>
        </Empty>
      </Page>
    )
  }
  return <Detalle key={s.id} s={s} />
}

function Detalle({ s }: { s: AdminRequest }) {
  const cambiar = useUpdateRequest(s.id)
  const borrar = useDeleteRequest(s.id)
  const [confirmar, setConfirmar] = useState(false), [escribir, setEscribir] = useState(false), [parar, setParar] = useState(false), [despedir, setDespedir] = useState(false)
  const [notas, setNotas] = useState(s.notas ?? '')
  const estado = ESTADOS[s.status], r = s.answers, noches = nochesDe(r)
  const activa = s.status === 'aceptada' || s.status === 'en_revision' || s.status === 'entregada'
  const datos = [
    ['Cuándo', fechasCortas(r), `${noches} ${noches === 1 ? 'noche' : 'noches'}`],
    ['Quiénes', resumenGrupo(r), r.menores.length ? `Edades: ${r.menores.map(e => e || '<1').join(', ')}` : ''],
    ['Salen de', r.salida || 'Sin decir', ''],
    ['Presupuesto', textoPresupuesto(r), ''],
  ]

  return (
    <Page width="wide">
      <header className="relative -mx-4 -mt-5 overflow-hidden text-white md:mx-0 md:mt-0 md:rounded-3xl">
        <FotoSitio sitio={fotoDestino(r)} icono={Compass} className="absolute inset-0 size-full" />
        <span className="absolute inset-0 bg-linear-to-t from-black/85 via-black/55 to-black/25" />
        <div className="relative flex min-h-80 flex-col justify-between gap-16 p-4 md:p-8">
          <div className="flex items-center justify-between gap-3">
            <Button asChild variant="secondary" size="sm"><Link to={VOLVER.to}><ArrowLeft aria-hidden="true" />{VOLVER.label}</Link></Button>
            <Badge tone={estado.tone} solid>{estado.label}</Badge>
          </div>
          <div>
            <p className="text-white/90">{s.nombre} · {formatDate(s.created_at, "d 'de' MMMM, HH:mm")}</p>
            <h1 className="mt-1 break-words font-serif text-4xl font-medium leading-[1.05] tracking-tight md:text-5xl">{textoDestino(r)}</h1>
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-white/25 pt-5 lg:grid-cols-4">
              {datos.map(([k, v, sub]) => <div key={k} className="min-w-0"><dt className="text-sm text-white/75">{k}</dt><dd className="break-words font-medium">{v}{sub && <span className="block text-sm font-normal text-white/80">{sub}</span>}</dd></div>)}
            </dl>
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-8 lg:mt-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="min-w-0 space-y-8">
          {s.status === 'nueva' && (
            <Card className="border-2 border-primary">
              <h2 className="font-serif text-2xl font-medium">¿La preparáis?</h2>
              <p className="mt-1.5 text-muted-foreground">Léela entera antes de decidir. El cliente no recibe ningún aviso: al aceptarla te preparamos un mensaje con el precio para que se lo mandes.</p>
              <Coincide s={s} />
              <div className="mt-5 flex flex-wrap gap-3">
                <Button variant="primary" size="lg" loading={cambiar.isPending} onClick={() => cambiar.mutate({ p_status: 'aceptada' }, { onSuccess: () => setEscribir(true) })}><Check aria-hidden="true" />Aceptar</Button>
                <Button variant="outline" size="lg" disabled={cambiar.isPending} onClick={() => cambiar.mutate({ p_status: 'descartada' })}><X aria-hidden="true" />Descartar</Button>
              </div>
            </Card>
          )}
          {s.status === 'descartada' && (
            <Notice tone="neutral" action={<Button variant="outline" size="sm" loading={cambiar.isPending} onClick={() => cambiar.mutate({ p_status: s.accepted_at ? 'aceptada' : 'nueva' })}>Recuperar</Button>}>
              {s.accepted_at ? 'No siguió adelante.' : 'La descartaste.'} Se borra sola a los 12 meses.{s.pago1_at && ' Había pagado: si le devuelves algo, apúntalo en las notas.'}
              {!s.accepted_at && <><span className="mt-1 block">El cliente no recibe ningún aviso. Si no es spam, contéstale.</span><Button variant="outline" size="sm" className="mt-3" onClick={() => setDespedir(true)}><MessageSquareText aria-hidden="true" />Ver el mensaje</Button></>}
            </Notice>
          )}
          {!s.avisada_at && <Notice tone="warning" icon={MailWarning}>El correo de aviso de esta solicitud no llegó a salir.</Notice>}
          {(s.status === 'aceptada' || s.status === 'en_revision') && <Avance s={s} />}
          {activa && <Preparar s={s} escribir={() => setEscribir(true)} />}
          <EscribirCliente s={s} open={escribir} onOpenChange={setEscribir} />
          <MensajeCliente open={despedir} onOpenChange={setDespedir} titulo="Dile que esta vez no" correo={s.correo} asunto="Tu solicitud de viaje" preparado={mensajeDescartar(s)} />

          <Section title="Lo que nos ha contado">
            <div className="gap-4 md:columns-2">
              {bloques(r).map(b => (
                <Card key={b.titulo} className="mb-4 break-inside-avoid">
                  <h3 className="font-serif text-xl font-medium">{b.titulo}</h3>
                  <dl className="mt-3 space-y-3">
                    {b.filas.map(([k, v]) => (
                      <div key={k}>
                        {(b.filas.length > 1 || k !== b.titulo) && <dt className="text-sm text-muted-foreground">{k}</dt>}
                        <dd className="whitespace-pre-wrap break-words">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </Card>
              ))}
            </div>
            {s.salud_at && <Notice tone="neutral" icon={HeartPulse}>Dio permiso para usar sus datos de salud en este viaje.</Notice>}
          </Section>
        </div>

        <aside className="min-w-0 space-y-5 lg:sticky lg:top-32">
          <Card>
            <h2 className="title-card">{s.nombre}</h2>
            <ul className="mt-3 space-y-2 text-[0.9375rem]">
              {s.correo && <Contacto icono={Mail} href={correoA(s.correo, `Tu viaje: ${textoDestino(r)}`)}>{s.correo}</Contacto>}
              {s.telefono && <Contacto icono={Phone} href={`tel:${s.telefono.replace(/[^\d+]/g, '')}`}>{s.telefono}</Contacto>}
            </ul>
            {activa && s.status !== 'entregada' && <Button variant="outline" size="sm" className="mt-3" onClick={() => setEscribir(true)}><MessageSquareText aria-hidden="true" />Mensaje con el precio</Button>}
          </Card>
          {s.status !== 'descartada' && <Videollamada s={s} />}
          <Cobro s={s} />
          {activa && <VuestroTiempo s={s} />}
          <Card className="space-y-3">
            <div><label htmlFor="notas" className="title-card">Notas internas</label><p className="text-sm text-muted-foreground">Solo se ven aquí. No se pasan a Claude.</p></div>
            <Textarea id="notas" maxLength={5000} value={notas} onChange={e => setNotas(e.target.value)} placeholder="Lo que habéis hablado, cómo paga, qué recordar…" />
            <Button
              variant="outline" size="sm" loading={cambiar.isPending} disabled={notas.trim() === (s.notas ?? '')}
              onClick={() => cambiar.mutate({ p_notas: notas }, { onSuccess: () => { toast.success('Notas guardadas') } })}
            >
              Guardar notas
            </Button>
          </Card>
          {activa && s.status !== 'entregada' && <Button variant="ghost" size="sm" onClick={() => setParar(true)}><X aria-hidden="true" />No sigue adelante</Button>}
          <Confirm
            open={parar} onOpenChange={setParar} loading={cambiar.isPending} title="¿No sigue adelante?"
            description={`Pasa a «Descartadas» y deja de salir en «Hoy». No se borra nada y se puede recuperar.${s.pago1_at ? ' Si le vas a devolver todo el dinero, deshaz antes el pago para que no cuente como cobrado.' : ''}`}
            confirmLabel="No sigue adelante" onConfirm={() => cambiar.mutate({ p_status: 'descartada' }, { onSettled: () => setParar(false) })}
          />
          <Button variant="danger-ghost" size="sm" onClick={() => setConfirmar(true)}><Trash2 aria-hidden="true" />Borrar la solicitud</Button>
          <Confirm
            open={confirmar} onOpenChange={setConfirmar} danger loading={borrar.isPending}
            title="¿Borrar esta solicitud?"
            description={`Se borran las respuestas, los datos de contacto y lo apuntado de los pagos, y no se puede deshacer.${s.trip_id ? ' El viaje se queda.' : ''}`}
            confirmLabel="Borrar" onConfirm={() => borrar.mutate()}
          />
        </aside>
      </div>
    </Page>
  )
}

const Contacto = ({ icono: Icono, href, children }: { icono: LucideIcon; href: string; children: ReactNode }) => (
  <li><a href={href} className="flex min-h-9 items-center gap-2.5 text-accent-foreground hover:underline"><Icono className="size-4.5 shrink-0" aria-hidden="true" /><span className="min-w-0 break-all">{children}</span></a></li>
)

const diaMes = (f: string) => formatDate(f, "d 'de' MMMM")

/** Un paso del proceso: hecho, el que toca (abierto y destacado) o por venir. */
function PasoDe({ n, titulo, hecho, toca, texto, children }: { n: number; titulo: string; hecho: boolean; toca: boolean; texto: string; children?: ReactNode }) {
  return (
    <li className="relative pl-14 not-last:pb-7" aria-current={toca ? 'step' : undefined}>
      <span className={cn('absolute bottom-1 left-[1.1875rem] top-11 w-0.5 rounded-full in-[li:last-child]:hidden', hecho ? 'bg-primary' : 'bg-border')} aria-hidden="true" />
      <span className={cn('absolute left-0 top-0 grid size-10 place-items-center rounded-full font-semibold tabular-nums', hecho ? 'bg-primary text-primary-foreground' : toca ? 'border-2 border-primary bg-primary-soft text-accent-foreground' : 'bg-secondary text-muted-foreground')} aria-hidden="true">{hecho ? <Check className="size-5" strokeWidth={3} /> : n}</span>
      <h3 className={cn('pt-1.5 font-serif text-xl font-medium leading-tight', !hecho && !toca && 'text-muted-foreground')}>{titulo}{hecho && <span className="sr-only"> (hecho)</span>}</h3>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground">{texto}</p>
      {children && <div className="mt-3.5 flex flex-wrap items-end gap-2">{children}</div>}
    </li>
  )
}

/** De aceptada a entregada, con los dos cobros en su sitio. */
function Preparar({ s, escribir }: { s: AdminRequest; escribir: () => void }) {
  const { user } = useAuthStore()
  const { data: viajes } = useTrips()
  const cambiar = useUpdateRequest(s.id)
  const compartir = useShareTrip(s.trip_id ?? '')
  const { data: propuesta } = useProposal(s.id)
  const [confirmar, setConfirmar] = useState(false), [opinar, setOpinar] = useState(false), [preguntar, setPreguntar] = useState(false), [pedir, setPedir] = useState(false)
  const fin = finDe(s, viajes), vuelto = s.status === 'entregada' && !!fin && fin < format(new Date(), 'yyyy-MM-dd')
  // Solo los propios, los últimos creados primero: el de Claude acaba de nacer.
  const mios = (viajes ?? []).filter(v => v.user_id === user?.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const { toca: apunte, falta, mitades, precio } = cobro(s), apuntar = useDeal(s.id), entregada = s.status === 'entregada'
  const pasos = [
    { id: 'acepto', hecho: !!s.acepto_at },
    ...(precio ? [{ id: 'pago1', hecho: !!s.pago1_at }] : []),
    { id: 'claude', hecho: !!propuesta || !!s.trip_id },
    { id: 'elige', hecho: propuesta?.accion === 'crear' || !!s.trip_id },
    // Que exista no quiere decir que esté revisado: eso se sabe cuando se cobra o se entrega.
    { id: 'revisa', hecho: !!s.trip_id && (entregada || !!s.pago2_at) },
    ...(precio ? [{ id: 'pago2', hecho: !!s.pago2_at }] : []),
    { id: 'entrega', hecho: entregada },
    { id: 'opinion', hecho: false },
  ]
  // Si ya hay viaje y no se apuntó el sí, los cobros no se reclaman: se quedan a la vista por si se quieren apuntar.
  const sinCuenta = !s.acepto_at && !falta, deCobro = (id: string) => id === 'acepto' || id === 'pago1' || id === 'pago2'
  const actual = pasos.find(x => !x.hecho && !(sinCuenta && deCobro(x.id)))?.id
  const de = (id: string) => { const i = pasos.findIndex(x => x.id === id); return { n: i + 1, hecho: pasos[i].hecho, toca: actual === id && (id !== 'opinion' || vuelto) } }
  const conClaude = de('claude').hecho
  // Con el encargo ya en marcha, avisar de que espere no sirve de nada.
  const dia = conClaude ? null : esperaHasta(s, format(new Date(), 'yyyy-MM-dd')), empezar = dia && formatDate(dia, "d 'de' MMMM")
  const porElegir = !!propuesta?.lista_at && !propuesta.accion

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoParaClaude(s.id, s.answers, s))
      toast.success('Copiado. Pégalo en Claude.')
    } catch {
      toast.error('No se ha podido copiar')
    }
  }

  function invitar() {
    compartir.mutate(s.correo ?? '', {
      onSuccess: () => { if (s.status !== 'entregada') cambiar.mutate({ p_status: 'entregada' }) },
      onSettled: () => setConfirmar(false),
    })
  }

  const cobrar = (hito: 'pago1' | 'pago2') => (
    <>
      <Button variant={de(hito).toca ? 'primary' : 'outline'} onClick={() => setPedir(true)}><MessageSquareText aria-hidden="true" />Ver el mensaje</Button>
      <Button variant="outline" loading={apuntar.isPending} onClick={() => apuntar.mutate({ p_hito: hito })}><Check aria-hidden="true" />Ya ha pagado</Button>
    </>
  )

  return (
    <Section title="Preparar el viaje">
      <PidioYa s={s} open={preguntar} onOpenChange={setPreguntar} />
      <MensajePago s={s} open={pedir} onOpenChange={setPedir} />
      <Card asChild>
        <ol>
          <PasoDe {...de('acepto')} titulo="Dile el precio"
            texto={s.acepto_at ? `Te dijo que sí el ${diaMes(s.acepto_at)}.${precio ? '' : ' Esta vez no se cobra.'}`
              : `${precio ? `Son ${euros(precio)}.` : 'Esta vez no se cobra.'} ${conClaude ? 'Cuando te diga que sí, apúntalo aquí.' : 'Hasta que te diga que sí, no se lo pases a Claude.'}`}>
            {!s.acepto_at && <Button variant={de('acepto').toca ? 'primary' : 'outline'} onClick={escribir}><MessageSquareText aria-hidden="true" />Ver el mensaje</Button>}
            {!s.acepto_at && <Button variant="outline" loading={apuntar.isPending} onClick={() => precio ? setPreguntar(true) : apuntar.mutate({ p_hito: 'acepto', p_precio: precio })}><Check aria-hidden="true" />Ha dicho que sí</Button>}
          </PasoDe>
          {precio > 0 && (
            <PasoDe {...de('pago1')} titulo="Cobra la primera mitad"
              texto={s.pago1_at ? `${euros(mitades[0])}, cobrada el ${diaMes(s.pago1_at)}.` : `${euros(mitades[0])}${!s.acepto_at ? ', cuando te diga que sí.' : conClaude ? '. Todavía no la has apuntado.' : '. Espera a que te llegue para pasárselo a Claude.'}`}>
              {apunte === 'pago1' && cobrar('pago1')}
            </PasoDe>
          )}
          <PasoDe {...de('claude')} titulo="Pásaselo a Claude"
            texto={conClaude ? 'Ya tiene el encargo.' : 'Pégalo en un chat nuevo con los conectores y la búsqueda web activados. No lleva su nombre, correo ni teléfono. Verás aquí lo que va haciendo.'}>
            {empezar && (
              <Notice tone="info" icon={CalendarClock} title={`Podéis empezar el ${empezar}`} className="w-full">
                No pidió empezar ya: hasta entonces puede echarse atrás y no podríais cobrarle lo hecho.
                <Button variant="outline" size="sm" className="mt-3 flex" onClick={() => setPreguntar(true)}>Ha pedido empezar ya</Button>
              </Notice>
            )}
            <Button variant={de('claude').toca && !empezar ? 'primary' : conClaude ? 'ghost' : 'outline'} size={conClaude ? 'sm' : 'md'} className={cn(conClaude && '-ml-3')} onClick={copiar}><Copy aria-hidden="true" />{conClaude ? 'Copiar otra vez para Claude' : 'Copiar para Claude'}</Button>
          </PasoDe>
          <PasoDe {...de('elige')} titulo="Elige en su propuesta"
            texto={!propuesta ? s.trip_id ? 'Se hizo sin propuesta.' : 'Cuando la termine, aparecerá aquí.'
              : !propuesta.lista_at ? 'Claude la está preparando.'
                : s.trip_id ? 'El viaje ya está creado.' : propuesta.accion === 'crear' ? 'Le has dicho que cree el viaje.'
                  : propuesta.accion === 'rehacer' ? 'Le has pedido otra. Aparecerá aquí cuando la termine.'
                    : 'Está lista: elige lo que prefieras y pide los cambios que quieras.'}>
            {propuesta && (
              <Button asChild variant={porElegir && de('elige').toca ? 'primary' : 'outline'}>
                <Link to={`/admin/solicitudes/${s.id}/propuesta`}><ListChecks aria-hidden="true" />{porElegir ? 'Ver y elegir' : 'Ver la propuesta'}</Link>
              </Button>
            )}
            {propuesta && <EnlaceCliente s={s} f={propuesta} />}
            {propuesta && s.status !== 'entregada' && <Rondas id={s.id} />}
          </PasoDe>
          <PasoDe {...de('revisa')} titulo="Revisa el viaje"
            texto={s.trip_id ? `«${s.trip_name ?? 'El viaje'}» ya está enlazado.${entregada ? '' : ' Repásalo entero antes de seguir.'}` : 'Claude lo enlaza solo al crearlo. Si no lo ha hecho, elígelo aquí.'}>
            {s.trip_id && <Button asChild variant={s.status === 'entregada' ? 'outline' : 'primary'} className="h-11"><Link to={`/trips/${s.trip_id}`}><ExternalLink aria-hidden="true" />Abrir y revisar</Link></Button>}
            <Field label={s.trip_id ? 'Cambiar de viaje' : 'Viaje de esta solicitud'} className="min-w-0 flex-1 basis-60">
              <Select
                value={s.trip_id ?? ''} disabled={cambiar.isPending}
                onChange={e => e.target.value && cambiar.mutate({ p_trip: e.target.value, ...(s.status === 'aceptada' && { p_status: 'en_revision' }) })}
              >
                <option value="" disabled>Elige el viaje que ha creado Claude</option>
                {mios.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
              </Select>
            </Field>
            {s.trip_id && !vuelto && <AudiosPendientes viaje={s.trip_id} />}
            {s.trip_id && !vuelto && <PreciosReservas key={s.trip_id} s={s} viaje={s.trip_id} />}
          </PasoDe>
          {precio > 0 && (
            <PasoDe {...de('pago2')} titulo="Cobra la segunda mitad"
              texto={s.pago2_at ? `${euros(mitades[1])}, cobrada el ${diaMes(s.pago2_at)}.` : `${euros(mitades[1])}${entregada ? '. El viaje ya está entregado.' : ', con el viaje revisado y antes de entregarlo.'}`}>
              {falta === 'pago2' && cobrar('pago2')}
            </PasoDe>
          )}
          <PasoDe {...de('entrega')} titulo="Entrégalo"
            texto={entregada ? 'El cliente está invitado. Puede verlo, no cambiarlo.' : s.trip_id ? falta === 'pago2' ? 'Al invitarle ya lo tiene todo, también los enlaces: cobra antes la segunda mitad.' : 'Cuando esté revisado, invita al cliente. Podrá verlo, no cambiarlo.' : 'Le llegará una invitación por correo.'}>
            {s.trip_id && <Button variant={entregada ? 'ghost' : 'outline'} size={entregada ? 'sm' : 'md'} className={cn(entregada && '-ml-3')} disabled={!s.correo} onClick={() => setConfirmar(true)}><Send aria-hidden="true" />{entregada ? 'Volver a invitar' : 'Invitar al cliente'}</Button>}
          </PasoDe>
          <PasoDe {...de('opinion')} titulo="Pregúntale qué tal"
            texto={vuelto ? 'Ya ha vuelto. Pídele su opinión y permiso para publicarla. Si te contesta, guárdala en las notas internas.' : `Cuando vuelva${fin ? `, el ${formatDate(fin, "d 'de' MMMM")}` : ''}, tendrás aquí un mensaje para pedirle su opinión.`}>
            {vuelto && <Button variant={de('opinion').toca ? 'primary' : 'outline'} onClick={() => setOpinar(true)}><MessageSquareText aria-hidden="true" />Ver el mensaje</Button>}
          </PasoDe>
        </ol>
      </Card>
      <MensajeCliente open={opinar} onOpenChange={setOpinar} titulo="Pídele su opinión" correo={s.correo} asunto="¿Qué tal el viaje?" preparado={mensajeOpinion(s)} />
      <Confirm
        open={confirmar} onOpenChange={setConfirmar} loading={compartir.isPending}
        title={`¿Invitar a ${s.nombre}?`}
        description={`Le llegará un correo a ${s.correo} para ver «${s.trip_name}».${falta === 'pago2' && s.status !== 'entregada' ? ` Todavía no has apuntado la segunda mitad, ${euros(mitades[1])}.` : ''}`}
        confirmLabel="Invitar" onConfirm={invitar}
      />
    </Section>
  )
}
