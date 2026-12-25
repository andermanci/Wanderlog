import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { CalendarPlus, ExternalLink, Trash2, Video } from 'lucide-react'
import { Button, Card, Field, IconButton, Input, Notice } from '@/design'
import { useCalls, useSetCall } from '@/lib/queries/admin'
import { formatDate } from '@/lib/utils'
import { useAuthStore } from '@/store/authStore'
import type { AdminRequest, Llamada } from '@/types/database'
import { textoDestino } from '../../../supabase/functions/_shared/tripRequest'
import { enCalendario, enlaceMeet, vigente } from './llamada'
import { cargarGoogle, crearMeet } from './meet'
import { MensajeCliente } from './MensajeCliente'
import { mensajeLlamada } from './mensajes'

/** La videollamada con el cliente. Va por Google Meet: aquí se guarda la cita y se prepara el mensaje. */
export function Videollamada({ s }: { s: AdminRequest }) {
  const { data, isPending, isError, refetch } = useCalls(), guardar = useSetCall(s.id)
  const [abierto, setAbierto] = useState(false)
  if (isPending) return null
  const l = data?.find(x => x.request_id === s.id), viene = !!l && vigente(l, new Date())
  return (
    <Card>
      <h2 className="title-card">Videollamada</h2>
      {isError ? (
        <Notice tone="danger" className="mt-3" title="No se ha podido cargar"><button type="button" className="font-medium underline underline-offset-4" onClick={() => refetch()}>Reintentar</button></Notice>
      ) : l && viene ? (
        <>
          <div className="mt-2 flex items-start justify-between gap-3">
            <p className="font-serif text-xl font-medium leading-snug first-letter:uppercase">{formatDate(l.cuando, "EEEE d 'de' MMMM, HH:mm")}</p>
            <IconButton label="Quitar la videollamada" variant="ghost" disabled={guardar.isPending} onClick={() => guardar.mutate(null)}><Trash2 aria-hidden="true" /></IconButton>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild variant="primary" size="sm"><a href={l.enlace} target="_blank" rel="noreferrer"><Video aria-hidden="true" />Entrar</a></Button>
            <Button variant="outline" size="sm" onClick={() => setAbierto(true)}>Mensaje o cambiar</Button>
            <Button asChild variant="ghost" size="sm"><a href={enCalendario(l, textoDestino(s.answers))} target="_blank" rel="noreferrer"><CalendarPlus aria-hidden="true" />A mi calendario</a></Button>
          </div>
        </>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted-foreground">{l ? `La última era el ${formatDate(l.cuando, "d 'de' MMMM")}.` : 'Para conoceros o repasar la propuesta, por Google Meet.'}</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => setAbierto(true)}><Video aria-hidden="true" />{l ? 'Proponer otra' : 'Proponer videollamada'}</Button>
        </>
      )}
      {abierto && <Proponer s={s} antes={viene ? l : undefined} guardar={x => guardar.mutate(x)} cerrar={() => setAbierto(false)} />}
    </Card>
  )
}

function Proponer({ s, antes, guardar, cerrar }: { s: AdminRequest; antes?: Llamada; guardar: (x: Pick<Llamada, 'cuando' | 'enlace'>) => void; cerrar: () => void }) {
  const [dia, setDia] = useState(antes ? formatDate(antes.cuando, 'yyyy-MM-dd') : ''), [hora, setHora] = useState(antes ? formatDate(antes.cuando, 'HH:mm') : ''), [pegado, setPegado] = useState(antes?.enlace ?? '')
  const enlace = enlaceMeet(pegado), fecha = dia && hora ? new Date(`${dia}T${hora}`) : null
  const cuando = fecha && !Number.isNaN(fecha.getTime()) ? fecha.toISOString() : null
  // El reloj se mira al escribir la hora, no en cada pintado.
  const [pasada, setPasada] = useState(false)
  const correo = useAuthStore(x => x.user?.email)
  const [google, setGoogle] = useState<'cargando' | 'listo' | 'creando'>('cargando'), [fallo, setFallo] = useState('')
  useEffect(() => {
    let sigue = true
    cargarGoogle().then(() => { if (sigue) setGoogle('listo') }, (e: Error) => { if (sigue) setFallo(e.message) })
    return () => { sigue = false }
  }, [])
  function crear() {
    setGoogle('creando'); setFallo('')
    crearMeet(correo).then(setPegado, (e: Error) => setFallo(e.message)).finally(() => setGoogle('listo'))
  }
  const poner = (d: string, h: string) => { setDia(d); setHora(h); setPasada(!!d && !!h && new Date(`${d}T${h}`).getTime() < Date.now()) }
  return (
    <MensajeCliente
      open onOpenChange={x => { if (!x) cerrar() }} titulo="Proponer videollamada" correo={s.correo} asunto={`Videollamada sobre tu viaje: ${textoDestino(s.answers)}`}
      preparado={mensajeLlamada(s, cuando, enlace)} siCambia="Si cambias el día, la hora o el enlace, corrígelo también dentro del mensaje."
      listo={!!cuando && !!enlace && !pasada} alEnviar={() => { if (cuando && enlace) guardar({ cuando, enlace }) }}
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Día"><Input type="date" min={format(new Date(), 'yyyy-MM-dd')} value={dia} onChange={e => poner(e.target.value, hora)} /></Field>
          <Field label="Hora" error={pasada ? 'Esa hora ya ha pasado.' : undefined}><Input type="time" value={hora} onChange={e => poner(dia, e.target.value)} /></Field>
        </div>
        {!enlace && google !== 'cargando' && <Button variant="outline" loading={google === 'creando'} onClick={crear}><Video aria-hidden="true" />Crear enlace de Meet</Button>}
        {fallo && !enlace && (
          <Notice tone="warning" title={fallo}>
            Puedes crearla a mano: en Meet, «Nueva reunión» y «Crear una reunión para más tarde». Luego pega aquí el enlace.
            <Button asChild variant="outline" size="sm" className="mt-3 flex w-fit"><a href="https://meet.google.com/" target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" />Abrir Google Meet</a></Button>
          </Notice>
        )}
        <Field label="Enlace de Google Meet" error={pegado.trim() && !enlace ? 'Tiene que ser como meet.google.com/abc-defg-hij.' : undefined} hint={enlace ? undefined : 'Créalo con el botón o pega uno que ya tengas.'}>
          <Input inputMode="url" autoComplete="off" value={pegado} onChange={e => setPegado(e.target.value)} placeholder="https://meet.google.com/…" />
        </Field>
        <p className="text-sm text-muted-foreground">La cita se guarda al copiar el mensaje o abrirlo en el correo, y sale en «Hoy».</p>
      </div>
    </MensajeCliente>
  )
}
