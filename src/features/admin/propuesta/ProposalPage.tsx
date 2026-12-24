import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Hourglass, Inbox } from 'lucide-react'
import { Button, Empty, Notice, Page } from '@/design'
import { useAdminRequest, useAnswerProposal, useProposal, useProposalLink } from '@/lib/queries/admin'
import type { AdminProposal, AdminRequest } from '@/types/database'
import { textoRespuesta } from '../../../../supabase/functions/_shared/encargo'
import { limpiarMarcas, limpiarPropuesta } from '../../../../supabase/functions/_shared/propuesta'
import { contexto } from '../../../../supabase/functions/_shared/ruta'
import { cuentas, textoDestino } from '../../../../supabase/functions/_shared/tripRequest'
import { TablaSkeleton } from '../piezas'
import { Asistente } from './Asistente'
import { MisCambios } from './MisCambios'
import { Repaso } from './Repaso'
import { RespuestaCliente } from './RespuestaCliente'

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
  return <DelPanel key={f.data.id} s={s.data} f={f.data} volver={back.to} />
}

function DelPanel({ s, f, volver }: { s: AdminRequest; f: AdminProposal; volver: string }) {
  const navegar = useNavigate()
  const { mutateAsync } = useAnswerProposal(s.id)
  const enlace = useProposalLink(s.id).data
  const p = useMemo(() => limpiarPropuesta(f.content), [f.content]), ctx = useMemo(() => contexto(s.answers, s.precio), [s.answers, s.precio])
  const lista = !!f.lista_at, cerrada = !lista || s.status === 'entregada'
  if (!lista && !p.claves.length && !p.dias.length && p.rutas.length < 2 && p.fechas.length < 2 && !p.transportes.length && !p.bases.length) {
    return (
      <Page back={{ to: volver, label: 'La solicitud' }}>
        <Empty icon={Hourglass} title="Claude está empezando la propuesta" description="Irá apareciendo aquí según la prepara. Esto se actualiza solo." />
      </Page>
    )
  }
  const suya = enlace?.proposal_id === f.id && enlace.enviada_at ? enlace : null
  return (
    <Asistente
      p={p} inicial={limpiarMarcas(f.marcas)} lista={lista} cerrada={cerrada} pais={textoDestino(s.answers)} ctx={ctx} tope={cuentas(s.answers, s.precio).paraViaje}
      vista={f.lista_at ?? f.updated_at} salir={() => navegar(volver)}
      guardarEn={(marcas, accion) => mutateAsync({ id: f.id, marcas, accion })}
      aviso={suya && !cerrada ? { corto: 'Lo que ha elegido el cliente', contenido: ir => <RespuestaCliente p={p} nombre={s.nombre} id={s.id} enlace={suya} ir={ir} /> } : undefined}
      cabecera={e => <MisCambios p={p} id={s.id} respondida={!!f.accion && e.guardado === 'si'} error={e.guardado === 'error'} asegurar={e.asegurar} />}
      repaso={e => <Repaso p={p} suma={e.suma} tope={cuentas(s.answers, s.precio).paraViaje} ir={e.ir} previa={f.accion} respondida={!!f.accion && e.guardado === 'si'} texto={a => textoRespuesta(s.id, f.version, p, e.m, a, s.trip_id)} guardar={e.guardar} />}
    />
  )
}
