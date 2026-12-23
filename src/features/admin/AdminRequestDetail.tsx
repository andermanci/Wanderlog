import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Check, Copy, HeartPulse, Inbox, ListChecks, Mail, MailWarning, Send, Trash2, X } from 'lucide-react'
import { Badge, Button, Card, Confirm, Empty, Field, Notice, Page, Section, Select, Stack, Textarea } from '@/design'
import { useAdminRequest, useDeleteRequest, useProposal, useUpdateRequest } from '@/lib/queries/admin'
import { useShareTrip } from '@/lib/queries/sharing'
import { useTrips } from '@/lib/queries/trips'
import { useAuthStore } from '@/store/authStore'
import { formatDate } from '@/lib/utils'
import type { AdminRequest } from '@/types/database'
import { bloques, cuentas, textoDestino, textoFechas } from '../../../supabase/functions/_shared/tripRequest'
import { textoParaClaude } from '../../../supabase/functions/_shared/encargo'
import { Dato, Datos, TablaSkeleton } from './piezas'
import { ESTADOS } from './solicitudes'

const VOLVER = { to: '/admin/solicitudes', label: 'Solicitudes' }

export function AdminRequestDetailPage() {
  const { requestId } = useParams<{ requestId: string }>()
  const { data: s, isLoading, isError, refetch } = useAdminRequest(requestId)

  if (isLoading) return <Page back={VOLVER}><TablaSkeleton /></Page>
  if (isError) {
    return (
      <Page back={VOLVER}>
        <Notice tone="danger" title="No se ha podido cargar la solicitud" action={<Button variant="outline" size="sm" onClick={() => refetch()}>Reintentar</Button>} />
      </Page>
    )
  }
  if (!s) {
    return (
      <Page back={VOLVER}>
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
  const [confirmar, setConfirmar] = useState(false)
  const [notas, setNotas] = useState(s.notas ?? '')
  const estado = ESTADOS[s.status]
  const activa = s.status === 'aceptada' || s.status === 'en_revision' || s.status === 'entregada'

  return (
    <Page
      back={VOLVER}
      title={textoDestino(s.answers)}
      subtitle={`${textoFechas(s.answers)} · recibida el ${formatDate(s.created_at, "d MMM yyyy 'a las' HH:mm")}`}
    >
      <Stack>
        <div className="space-y-3">
          <Badge tone={estado.tone} solid={s.status === 'nueva'}>{estado.label}</Badge>
          {!s.avisada_at && (
            <Notice tone="warning" icon={MailWarning}>El correo de aviso de esta solicitud no llegó a salir.</Notice>
          )}
          {s.status === 'nueva' && (
            <Card className="space-y-4">
              <p className="text-sm text-muted-foreground">Léela entera antes de decidir. Al aceptarla podrás pasársela a Claude; el cliente no recibe ningún correo, así que escríbele tú.</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" loading={cambiar.isPending} onClick={() => cambiar.mutate({ p_status: 'aceptada' })}><Check aria-hidden="true" />Aceptar</Button>
                <Button variant="outline" disabled={cambiar.isPending} onClick={() => cambiar.mutate({ p_status: 'descartada' })}><X aria-hidden="true" />Descartar</Button>
              </div>
            </Card>
          )}
          {s.status === 'descartada' && (
            <Notice tone="neutral" action={<Button variant="outline" size="sm" loading={cambiar.isPending} onClick={() => cambiar.mutate({ p_status: 'nueva' })}>Recuperar</Button>}>
              La descartaste. Se borra sola a los 12 meses.
            </Notice>
          )}
        </div>

        <Cuentas s={s} />

        {activa && <Preparar s={s} />}

        <Section title="Contacto">
          <Card>
            <p className="title-card">{s.nombre}</p>
            <p className="mt-1 break-words text-sm text-muted-foreground">{[s.correo, s.telefono].filter(Boolean).join(' · ')}</p>
            <Button asChild variant="outline" size="sm" className="mt-4">
              <a href={`mailto:${encodeURIComponent(s.correo ?? '')}?subject=${encodeURIComponent(`Tu viaje: ${textoDestino(s.answers)}`)}`}><Mail aria-hidden="true" />Escribirle</a>
            </Button>
          </Card>
        </Section>

        <Section title="Lo que ha contestado">
          <div className="space-y-3">
            {bloques(s.answers).map(b => (
              <Card key={b.titulo}>
                <h3 className="title-card">{b.titulo}</h3>
                <dl className="mt-3 space-y-3">
                  {b.filas.map(([k, v]) => (
                    <div key={k} className="sm:grid sm:grid-cols-[11rem_1fr] sm:gap-4">
                      <dt className="text-sm text-muted-foreground">{k}</dt>
                      <dd className="whitespace-pre-wrap break-words text-[0.9375rem]">{v}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
            ))}
            {s.salud_at && <Notice tone="neutral" icon={HeartPulse}>Dio permiso para usar sus datos de salud en este viaje.</Notice>}
          </div>
        </Section>

        <Section title="Notas internas" description="Solo se ven aquí. No se pasan a Claude.">
          <Card className="space-y-3">
            <Textarea aria-label="Notas internas" maxLength={5000} value={notas} onChange={e => setNotas(e.target.value)} placeholder="Precio acordado, lo que habéis hablado…" />
            <Button
              variant="outline" size="sm" loading={cambiar.isPending} disabled={notas.trim() === (s.notas ?? '')}
              onClick={() => cambiar.mutate({ p_notas: notas }, { onSuccess: () => { toast.success('Notas guardadas') } })}
            >
              Guardar notas
            </Button>
          </Card>
        </Section>

        <div>
          <Button variant="danger-ghost" onClick={() => setConfirmar(true)}><Trash2 aria-hidden="true" />Borrar la solicitud</Button>
          <Confirm
            open={confirmar} onOpenChange={setConfirmar} danger loading={borrar.isPending}
            title="¿Borrar esta solicitud?"
            description={`Se borran las respuestas y los datos de contacto, y no se puede deshacer.${s.trip_id ? ' El viaje se queda.' : ''}`}
            confirmLabel="Borrar" onConfirm={() => borrar.mutate()}
          />
        </div>
      </Stack>
    </Page>
  )
}

/** Lo que se cobraría con la tarifa y lo que le queda para viajar. */
function Cuentas({ s }: { s: AdminRequest }) {
  const c = cuentas(s.answers)
  const euros = (n: number) => `${n.toLocaleString('es-ES', { useGrouping: 'always' })} €`
  return (
    <Datos>
      <Dato valor={euros(c.tarifa)} etiqueta="Tu tarifa" sub={`${c.dias} días, ${c.personas} persona${c.personas === 1 ? '' : 's'}`} />
      <Dato valor={c.total === null ? 'Sin decidir' : euros(c.total)} etiqueta="Su presupuesto total" />
      {c.paraViaje !== null && <Dato valor={euros(c.paraViaje)} etiqueta="Le queda para el viaje" sub="es el tope que se le da a Claude" />}
    </Datos>
  )
}

/** De aceptada a entregada: Claude lo prepara, se enlaza el viaje y se invita. */
function Preparar({ s }: { s: AdminRequest }) {
  const { user } = useAuthStore()
  const { data: viajes } = useTrips()
  const cambiar = useUpdateRequest(s.id)
  const compartir = useShareTrip(s.trip_id ?? '')
  const { data: propuesta } = useProposal(s.id)
  const [confirmar, setConfirmar] = useState(false)
  // Solo los propios, los últimos creados primero: el de Claude acaba de nacer.
  const mios = (viajes ?? []).filter(v => v.user_id === user?.id).sort((a, b) => b.created_at.localeCompare(a.created_at))

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoParaClaude(s.id, s.answers))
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
      <Card className="space-y-6">
        <div>
          <h3 className="title-card">1. Pásaselo a Claude</h3>
          <p className="mb-3 mt-1 text-sm text-muted-foreground">Copia el encargo, sin su nombre, correo ni teléfono, y pégalo en un chat nuevo con los conectores y la búsqueda web activados. Investiga y deja una propuesta; todavía no crea nada.</p>
          <Button variant={s.trip_id || propuesta ? 'outline' : 'primary'} onClick={copiar}><Copy aria-hidden="true" />Copiar para Claude</Button>
        </div>
        <div>
          <h3 className="title-card">2. Elige en su propuesta</h3>
          <p className="mb-3 mt-1 text-sm text-muted-foreground">
            {!propuesta ? 'Cuando la termine, la verás aquí con opciones para marcar.'
              : !propuesta.lista_at ? 'Claude la está preparando.'
                : propuesta.accion === 'crear' ? 'Contestada: le has dicho que cree el viaje.'
                  : propuesta.accion === 'rehacer' ? 'Contestada: le has pedido otra. Aparecerá aquí cuando la termine.'
                    : 'Está lista. Marca lo que prefieras y copia la respuesta para Claude.'}
          </p>
          {propuesta && (
            <Button asChild variant={propuesta.lista_at && !propuesta.accion ? 'primary' : 'outline'}>
              <Link to={`/admin/solicitudes/${s.id}/propuesta`}><ListChecks aria-hidden="true" />{propuesta.lista_at && !propuesta.accion ? 'Ver y elegir' : 'Ver la propuesta'}</Link>
            </Button>
          )}
        </div>
        <div>
          <h3 className="title-card">3. Enlaza el viaje</h3>
          <p className="mt-1 text-sm text-muted-foreground">Claude lo enlaza solo al crearlo. Si no lo ha hecho, elígelo aquí.</p>
          <div className="mt-3 flex flex-wrap items-end gap-2">
            <Field label="Viaje de esta solicitud" className="min-w-0 flex-1 basis-60">
              <Select
                value={s.trip_id ?? ''} disabled={cambiar.isPending}
                onChange={e => e.target.value && cambiar.mutate({ p_trip: e.target.value, ...(s.status === 'aceptada' && { p_status: 'en_revision' }) })}
              >
                <option value="" disabled>Elige el viaje que ha creado Claude</option>
                {mios.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
              </Select>
            </Field>
            {s.trip_id && <Button asChild variant="outline" className="h-11"><Link to={`/trips/${s.trip_id}`}>Abrir y revisar</Link></Button>}
          </div>
        </div>
        <div>
          <h3 className="title-card">4. Entrégalo</h3>
          <p className="mb-3 mt-1 text-sm text-muted-foreground">
            {s.trip_id ? 'Cuando esté revisado, invita al cliente. Podrá verlo, no cambiarlo.' : 'Primero enlaza el viaje.'}
          </p>
          <Button variant={s.trip_id && s.status !== 'entregada' ? 'primary' : 'outline'} disabled={!s.trip_id || !s.correo} onClick={() => setConfirmar(true)}>
            <Send aria-hidden="true" />{s.status === 'entregada' ? 'Volver a invitar' : 'Invitar al cliente'}
          </Button>
          <Confirm
            open={confirmar} onOpenChange={setConfirmar} loading={compartir.isPending}
            title={`¿Invitar a ${s.nombre}?`}
            description={`Le llegará un correo a ${s.correo} para ver «${s.trip_name}».`}
            confirmLabel="Invitar" onConfirm={invitar}
          />
        </div>
      </Card>
    </Section>
  )
}
