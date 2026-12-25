import { useState, type ReactNode } from 'react'
import { format } from 'date-fns'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, CalendarClock, Check, Compass, Copy, ExternalLink, HeartPulse, Inbox, ListChecks, Mail, MailWarning, MessageSquareText, Phone, Send, Trash2, Wallet, X, type LucideIcon } from 'lucide-react'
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
import { VuestroTiempo } from './VuestroTiempo'
import { EnlaceCliente } from './propuesta/EnlaceCliente'
import { FotoSitio } from './propuesta/Foto'
import { euros } from './propuesta/formato'
import { cobro, ESTADOS, esperaHasta, FALTA, fechasCortas, finDe, fotoDestino, nochesDe } from './solicitudes'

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

/** De aceptada a entregada: Claude lo prepara, se enlaza el viaje y se invita. */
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
  const hechos = [!!propuesta || !!s.trip_id, propuesta?.accion === 'crear' || !!s.trip_id, !!s.trip_id, s.status === 'entregada']
  const { falta, mitades, precio } = cobro(s), apuntar = useDeal(s.id)
  // Con el encargo ya en marcha, avisar de que espere no sirve de nada.
  const dia = hechos[0] ? null : esperaHasta(s, format(new Date(), 'yyyy-MM-dd')), empezar = dia && formatDate(dia, "d 'de' MMMM")
  const toca = hechos.indexOf(false), porElegir = !!propuesta?.lista_at && !propuesta.accion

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

  return (
    <Section title="Preparar el viaje">
      {(falta || empezar) && (
        <Notice
          tone="info" icon={falta === 'acepto' ? MessageSquareText : falta ? Wallet : CalendarClock} className="mb-4"
          title={falta === 'acepto' ? 'Antes de prepararlo, dile el precio' : falta ? `${FALTA[falta]}: ${euros(mitades[falta === 'pago1' ? 0 : 1])}` : `Podéis empezar el ${empezar}`}
        >
          {falta === 'acepto' ? 'Hasta que te diga que sí, no se lo pases a Claude.' : falta === 'pago1' ? 'Espera a que te llegue para pasárselo a Claude.' : falta && (s.status === 'entregada' ? 'El viaje ya está entregado.' : 'Pídesela cuando el viaje esté revisado y entrégalo al cobrarla.')}
          {empezar && `${falta ? ` Y como no pidió empezar ya, no antes del ${empezar}` : 'No pidió empezar ya'}: hasta entonces puede echarse atrás y no podríais cobrarle lo hecho.`}
          <div className="mt-3 flex flex-wrap gap-2">
            {falta === 'acepto' && <Button variant="outline" size="sm" onClick={escribir}><MessageSquareText aria-hidden="true" />Ver el mensaje</Button>}
            {falta && falta !== 'acepto' && <Button variant="outline" size="sm" onClick={() => setPedir(true)}><MessageSquareText aria-hidden="true" />Ver el mensaje</Button>}
            {falta && <Button variant="outline" size="sm" loading={apuntar.isPending} onClick={() => falta === 'acepto' && precio ? setPreguntar(true) : apuntar.mutate({ p_hito: falta, ...(falta === 'acepto' && { p_precio: precio }) })}><Check aria-hidden="true" />{falta === 'acepto' ? 'Ha dicho que sí' : 'Ya ha pagado'}</Button>}
            {empezar && <Button variant="outline" size="sm" onClick={() => setPreguntar(true)}><CalendarClock aria-hidden="true" />Ha pedido empezar ya</Button>}
          </div>
        </Notice>
      )}
      <PidioYa s={s} open={preguntar} onOpenChange={setPreguntar} />
      <MensajePago s={s} open={pedir} onOpenChange={setPedir} />
      <Card asChild>
        <ol>
          <PasoDe n={1} titulo="Pásaselo a Claude" hecho={hechos[0]} toca={toca === 0}
            texto={hechos[0] ? 'Ya tiene el encargo.' : 'Pégalo en un chat nuevo con los conectores y la búsqueda web activados. No lleva su nombre, correo ni teléfono. Verás aquí lo que va haciendo.'}>
            <Button variant={toca === 0 ? empezar ? 'outline' : 'primary' : 'ghost'} size={toca === 0 ? 'md' : 'sm'} className={cn(toca !== 0 && '-ml-3')} onClick={copiar}><Copy aria-hidden="true" />{hechos[0] ? 'Copiar otra vez para Claude' : 'Copiar para Claude'}</Button>
          </PasoDe>
          <PasoDe n={2} titulo="Elige en su propuesta" hecho={hechos[1]} toca={toca === 1}
            texto={!propuesta ? hechos[1] ? 'Se hizo sin propuesta.' : 'Cuando la termine, aparecerá aquí.'
              : !propuesta.lista_at ? 'Claude la está preparando.'
                : propuesta.accion === 'crear' ? 'Le has dicho que cree el viaje.'
                  : propuesta.accion === 'rehacer' ? 'Le has pedido otra. Aparecerá aquí cuando la termine.'
                    : 'Está lista: elige lo que prefieras y pide los cambios que quieras.'}>
            {propuesta && (
              <Button asChild variant={porElegir && toca === 1 ? 'primary' : 'outline'}>
                <Link to={`/admin/solicitudes/${s.id}/propuesta`}><ListChecks aria-hidden="true" />{porElegir ? 'Ver y elegir' : 'Ver la propuesta'}</Link>
              </Button>
            )}
            {propuesta && <EnlaceCliente s={s} f={propuesta} />}
            {propuesta && s.status !== 'entregada' && <Rondas id={s.id} />}
          </PasoDe>
          <PasoDe n={3} titulo="Revisa el viaje" hecho={hechos[2]} toca={toca === 2}
            texto={s.trip_id ? `«${s.trip_name ?? 'El viaje'}» ya está enlazado. Repásalo antes de entregarlo.` : 'Claude lo enlaza solo al crearlo. Si no lo ha hecho, elígelo aquí.'}>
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
          <PasoDe n={4} titulo="Entrégalo" hecho={hechos[3]} toca={toca === 3}
            texto={hechos[3] ? 'El cliente está invitado. Puede verlo, no cambiarlo.' : s.trip_id ? falta === 'pago2' ? 'Cobra antes la segunda mitad: al invitarle ya lo tiene todo, también los enlaces.' : 'Cuando esté revisado, invita al cliente. Podrá verlo, no cambiarlo.' : 'Le llegará una invitación por correo.'}>
            {s.trip_id && <Button variant={hechos[3] ? 'ghost' : 'outline'} size={hechos[3] ? 'sm' : 'md'} className={cn(hechos[3] && '-ml-3')} disabled={!s.correo} onClick={() => setConfirmar(true)}><Send aria-hidden="true" />{hechos[3] ? 'Volver a invitar' : 'Invitar al cliente'}</Button>}
          </PasoDe>
          <PasoDe n={5} titulo="Pregúntale qué tal" hecho={false} toca={vuelto}
            texto={vuelto ? 'Ya ha vuelto. Pídele su opinión y permiso para publicarla. Si te contesta, guárdala en las notas internas.' : `Cuando vuelva${fin ? `, el ${formatDate(fin, "d 'de' MMMM")}` : ''}, tendrás aquí un mensaje para pedirle su opinión.`}>
            {vuelto && <Button variant="primary" onClick={() => setOpinar(true)}><MessageSquareText aria-hidden="true" />Ver el mensaje</Button>}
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
