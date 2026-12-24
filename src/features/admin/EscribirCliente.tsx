import { useState } from 'react'
import { Field, Input } from '@/design'
import { PUBLICADAS } from '@/lib/condiciones'
import { useDeal } from '@/lib/queries/admin'
import type { AdminRequest } from '@/types/database'
import { cuentas, textoDestino } from '../../../supabase/functions/_shared/tripRequest'
import { MensajeCliente } from './MensajeCliente'
import { mensajeAceptar } from './mensajes'
import { euros } from './propuesta/formato'
import { precioValido } from './solicitudes'

/** El mensaje con el precio, al aceptar una solicitud. */
export function EscribirCliente({ s, open, onOpenChange }: { s: AdminRequest; open: boolean; onOpenChange: (x: boolean) => void }) {
  const { tarifa, precio: acordado, dias, personas } = cuentas(s.answers, s)
  const guardar = useDeal(s.id), pagado = !!s.pago1_at
  // null = el precio guardado o, si no hay, la tarifa.
  const [escrito, setEscrito] = useState<string | null>(null)
  const precio = escrito ?? String(acordado), n = precioValido(precio), vale = n !== null
  // El precio que se manda es el que queda en la ficha.
  const fijar = () => { if (n !== null && !pagado && n !== s.precio) guardar.mutate({ p_precio: n }, { onSuccess: () => setEscrito(null) }) }
  return (
    <MensajeCliente
      open={open} onOpenChange={onOpenChange} titulo="Escribe al cliente" correo={s.correo} asunto={`Tu viaje: ${textoDestino(s.answers)}`}
      preparado={mensajeAceptar(s, n ?? acordado, PUBLICADAS ? `${location.origin}/condiciones` : undefined)} siCambia="Si cambia el precio, corrígelo arriba y también dentro del mensaje." listo={vale} alEnviar={fijar}
    >
      <Field label="Precio, en euros" hint={pagado ? 'Ya ha pagado la primera mitad: el precio no se puede cambiar.' : `Al enviarlo o copiarlo, queda guardado en la ficha. Según vuestra tarifa: ${euros(tarifa)} por ${dias} días y ${personas} ${personas === 1 ? 'persona' : 'personas'}.`} error={vale ? undefined : 'Escribe un número entero, sin puntos ni comas.'}>
        <Input inputMode="numeric" value={precio} disabled={pagado} onChange={e => setEscrito(e.target.value.trim())} />
      </Field>
    </MensajeCliente>
  )
}
