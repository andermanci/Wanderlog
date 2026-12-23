import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Copy, ExternalLink, Link2, Mail, MessageCircleReply } from 'lucide-react'
import { Button, Confirm } from '@/design'
import { useLinkAction, useProposalLink } from '@/lib/queries/admin'
import { formatDate } from '@/lib/utils'
import { useAuthStore } from '@/store/authStore'
import type { AdminProposal, AdminRequest } from '@/types/database'
import { limpiarPropuesta } from '../../../../supabase/functions/_shared/propuesta'
import { textoDestino } from '../../../../supabase/functions/_shared/tripRequest'
import { copiarFotos } from './fotos'

const cuando = (t: string) => formatDate(t, "d 'de' MMMM, HH:mm")

/** Enseñarle la propuesta al cliente: crear el enlace, mandárselo y saber si ha contestado. */
export function EnlaceCliente({ s, f }: { s: AdminRequest; f: AdminProposal }) {
  const { data: enlace, isError, isPending } = useProposalLink(s.id)
  const accion = useLinkAction(s.id), qc = useQueryClient(), uid = useAuthStore(x => x.user?.id)
  const [retirar, setRetirar] = useState(false)
  if (isPending) return null
  if (isError) return <p className="w-full text-sm text-destructive">No se ha podido mirar si está compartida con el cliente.</p>

  const abierta = !!f.lista_at && !f.accion && (s.status === 'aceptada' || s.status === 'en_revision')
  const caducado = !!enlace && new Date(enlace.caduca_at) < new Date()
  const compartir = () => accion.mutate({ hacer: 'compartir', propuesta: f.id }, { onSuccess: () => {
    toast.success('Ya la puede ver con su enlace')
    if (uid) void copiarFotos(qc, uid, limpiarPropuesta(f.content), textoDestino(s.answers))
  } })
  if (!enlace || caducado) return abierta && (
    <div className="w-full border-t border-border pt-4">
      <p className="mb-3 text-[0.9375rem] text-muted-foreground">{caducado ? 'El enlace del cliente ha caducado.' : 'También puede elegir el cliente, con los precios a la vista. No ve vuestra tarifa, las dudas ni las notas. Repásala tú antes.'}</p>
      <Button variant="outline" loading={accion.isPending} onClick={compartir}><Link2 aria-hidden="true" />{caducado ? 'Crear otro enlace' : 'Enseñársela al cliente'}</Button>
    </div>
  )

  const url = `${window.location.origin}/propuesta/${enlace.token}`
  const mensaje = `Hola, ${s.nombre.split(' ')[0]}:\n\nYa tienes la propuesta de tu viaje. En este enlace puedes ver los días, los hoteles y los precios, elegir lo que más te guste y escribirnos lo que cambiarías:\n\n${url}\n\nSe guarda solo. Cuando la tengas, pulsa «Enviar mi respuesta» al final. No reservas ni pagas nada. El enlace es personal: no lo compartas con nadie que no viaje contigo.`
  const deAhora = enlace.proposal_id === f.id
  const copiar = (t: string, dicho: string) => navigator.clipboard.writeText(t).then(() => { toast.success(dicho) }, () => { toast.error('No se ha podido copiar') })
  const estado = enlace.enviada_at ? enlace.pasada_at ? 'Su respuesta ya está en tu selección.' : `Contestó el ${cuando(enlace.enviada_at)}.`
    : !deAhora ? 'Tiene la versión anterior y ya no puede contestar en ella.'
      : enlace.vista_at ? `La abrió el ${cuando(enlace.vista_at)}. Todavía no ha contestado.` : 'Todavía no la ha abierto.'
  return (
    <div className="w-full space-y-3 border-t border-border pt-4">
      <p className="text-[0.9375rem]"><span className="font-medium">El cliente tiene su enlace.</span> <span className="text-muted-foreground">{estado}</span></p>
      <div className="flex flex-wrap gap-2">
        {deAhora && enlace.enviada_at && !enlace.pasada_at && abierta && <Button asChild variant="primary"><Link to={`/admin/solicitudes/${s.id}/propuesta?paso=aviso`}><MessageCircleReply aria-hidden="true" />Ver lo que ha elegido</Link></Button>}
        {!deAhora && abierta && <Button variant="primary" loading={accion.isPending} onClick={compartir}><Link2 aria-hidden="true" />Enseñarle la versión nueva</Button>}
        <Button variant="outline" onClick={() => copiar(mensaje, 'Mensaje copiado, con su enlace')}><Copy aria-hidden="true" />Copiar mensaje</Button>
        {s.correo && <Button asChild variant="outline"><a href={`mailto:${encodeURIComponent(s.correo)}?subject=${encodeURIComponent(`Tu viaje: ${textoDestino(s.answers)}`)}&body=${encodeURIComponent(mensaje.replace(/\n/g, '\r\n'))}`}><Mail aria-hidden="true" />Escribirle</a></Button>}
      </div>
      <div className="-ml-3 flex flex-wrap">
        <Button variant="ghost" size="sm" onClick={() => copiar(url, 'Enlace copiado')}><Link2 aria-hidden="true" />Copiar solo el enlace</Button>
        <Button asChild variant="ghost" size="sm"><a href={url} target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" />Ver como el cliente</a></Button>
        <Button variant="ghost" size="sm" onClick={() => setRetirar(true)}>Dejar de compartir</Button>
      </div>
      <Confirm
        open={retirar} onOpenChange={setRetirar} loading={accion.isPending}
        title="¿Dejar de compartir la propuesta?" description="Su enlace dejará de funcionar y se borrará lo que haya marcado en él. Lo que ya hayas pasado a tu selección se queda."
        confirmLabel="Dejar de compartir" onConfirm={() => accion.mutate({ hacer: 'retirar' }, { onSettled: () => setRetirar(false) })}
      />
    </div>
  )
}
