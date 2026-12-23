import { useState } from 'react'
import { toast } from 'sonner'
import { Copy, Mail, RotateCcw } from 'lucide-react'
import { Button, Field, Input, Notice, Panel, Textarea } from '@/design'
import type { AdminRequest } from '@/types/database'
import { cuentas, textoDestino } from '../../../supabase/functions/_shared/tripRequest'
import { correoA, mensajeAceptar } from './mensajes'
import { euros } from './propuesta/formato'

/** El mensaje para el cliente al aceptar su solicitud: se revisa aquí y se envía desde el correo o WhatsApp. */
export function EscribirCliente({ s, open, onOpenChange }: { s: AdminRequest; open: boolean; onOpenChange: (x: boolean) => void }) {
  const { tarifa, dias, personas } = cuentas(s.answers)
  const [precio, setPrecio] = useState(String(tarifa))
  // null = el texto preparado, que sigue al precio. Al tocarlo, manda lo escrito.
  const [propio, setPropio] = useState<string | null>(null)
  const n = Number(precio), vale = Number.isInteger(n) && n > 0 && n < 20000, texto = propio ?? mensajeAceptar(s, vale ? n : tarifa)
  const copiar = () => navigator.clipboard.writeText(texto).then(() => { toast.success('Mensaje copiado') }, () => { toast.error('No se ha podido copiar. Selecciónalo y cópialo a mano.') })
  return (
    <Panel open={open} onOpenChange={onOpenChange} title="Escribe al cliente" description="Revísalo antes de enviarlo. La web no le manda nada por su cuenta.">
      <div className="space-y-5">
        <Field label="Precio, en euros" hint={`Según vuestra tarifa: ${euros(tarifa)} por ${dias} días y ${personas} ${personas === 1 ? 'persona' : 'personas'}.`} error={vale ? undefined : 'Escribe un número entero, sin puntos ni comas.'}>
          <Input inputMode="numeric" value={precio} disabled={propio !== null} onChange={e => setPrecio(e.target.value.trim())} />
        </Field>
        {propio !== null && (
          <Notice tone="info" action={<Button variant="outline" size="sm" onClick={() => setPropio(null)}><RotateCcw aria-hidden="true" />Volver al original</Button>}>
            Has cambiado el texto. Si cambia el precio, corrígelo dentro del mensaje.
          </Notice>
        )}
        <Field label="Mensaje"><Textarea rows={16} value={texto} onChange={e => setPropio(e.target.value)} /></Field>
        <div className="flex flex-wrap gap-2">
          {s.correo && (vale
            ? <Button asChild variant="primary"><a href={correoA(s.correo, `Tu viaje: ${textoDestino(s.answers)}`, texto)}><Mail aria-hidden="true" />Abrir en el correo</a></Button>
            : <Button variant="primary" disabled><Mail aria-hidden="true" />Abrir en el correo</Button>)}
          <Button variant="outline" disabled={!vale} onClick={copiar}><Copy aria-hidden="true" />Copiar mensaje</Button>
        </div>
      </div>
    </Panel>
  )
}
