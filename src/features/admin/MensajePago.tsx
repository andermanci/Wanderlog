import { format } from 'date-fns'
import { useState } from 'react'
import { Field, Input } from '@/design'
import type { AdminRequest } from '@/types/database'
import { textoDestino } from '../../../supabase/functions/_shared/tripRequest'
import { MensajeCliente } from './MensajeCliente'
import { mensajePago } from './mensajes'
import { cobro, esperaHasta } from './solicitudes'

const CLAVE = 'wanderlog-como-pagar'
const leer = () => { try { return localStorage.getItem(CLAVE) ?? '' } catch { return '' } }

/** Cómo pagar cada mitad. El número de cuenta se recuerda solo en este dispositivo. */
export function MensajePago({ s, open, onOpenChange }: { s: AdminRequest; open: boolean; onOpenChange: (x: boolean) => void }) {
  const [como, setComo] = useState(leer), { mitades } = cobro(s), n = s.pago1_at ? 2 : 1
  return (
    <MensajeCliente
      open={open} onOpenChange={onOpenChange} titulo={n === 1 ? 'Cómo pagar la primera mitad' : 'Pide la segunda mitad'} correo={s.correo} asunto={`Tu viaje: ${textoDestino(s.answers)}`}
      preparado={mensajePago(s, n, mitades[n - 1], como.trim(), !!esperaHasta(s, format(new Date(), 'yyyy-MM-dd')))}
      siCambia="Si cambias cómo se paga, corrígelo también dentro del mensaje." listo={!!como.trim()}
      alEnviar={() => { try { localStorage.setItem(CLAVE, como.trim()) } catch { /* se vuelve a escribir y ya está */ } }}
    >
      <Field label="Cómo os pagan" hint="Por ejemplo: «transferencia a ES00…, a nombre de…». Se recuerda solo en este dispositivo.">
        <Input value={como} maxLength={300} onChange={e => setComo(e.target.value)} />
      </Field>
    </MensajeCliente>
  )
}
