import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Copy, Mail, RotateCcw } from 'lucide-react'
import { Button, Field, Notice, Panel, Textarea } from '@/design'
import { correoA } from './mensajes'

interface Props {
  open: boolean; onOpenChange: (x: boolean) => void
  titulo: string; correo: string | null; asunto: string
  /** El texto preparado. Manda hasta que se toca. */
  preparado: string
  /** Qué recordar cuando el texto ya no es el preparado. */
  siCambia?: string
  /** false: falta algo y todavía no se puede enviar. */
  listo?: boolean
  alEnviar?: () => void
  children?: ReactNode
}

/** Un mensaje preparado para el cliente: se revisa aquí y se envía desde el correo o WhatsApp. */
export function MensajeCliente({ open, onOpenChange, titulo, correo, asunto, preparado, siCambia, listo = true, alEnviar, children }: Props) {
  const [propio, setPropio] = useState<string | null>(null)
  const texto = propio ?? preparado
  const copiar = () => navigator.clipboard.writeText(texto).then(() => { toast.success('Mensaje copiado'); alEnviar?.() }, () => { toast.error('No se ha podido copiar. Selecciónalo y cópialo a mano.') })
  return (
    <Panel open={open} onOpenChange={onOpenChange} title={titulo} description="Revísalo antes de enviarlo. La web no le manda nada por su cuenta.">
      <div className="space-y-5">
        {children}
        {propio !== null && (
          <Notice tone="info" action={<Button variant="outline" size="sm" onClick={() => setPropio(null)}><RotateCcw aria-hidden="true" />Volver al original</Button>}>
            Has cambiado el texto.{siCambia && ` ${siCambia}`}
          </Notice>
        )}
        <Field label="Mensaje"><Textarea rows={16} value={texto} onChange={e => setPropio(e.target.value)} /></Field>
        <div className="flex flex-wrap gap-2">
          {correo && (listo
            ? <Button asChild variant="primary"><a href={correoA(correo, asunto, texto)} onClick={alEnviar}><Mail aria-hidden="true" />Abrir en el correo</a></Button>
            : <Button variant="primary" disabled><Mail aria-hidden="true" />Abrir en el correo</Button>)}
          <Button variant="outline" disabled={!listo} onClick={copiar}><Copy aria-hidden="true" />Copiar mensaje</Button>
        </div>
      </div>
    </Panel>
  )
}
