import { useState } from 'react'
import { toast } from 'sonner'
import { Copy } from 'lucide-react'
import { Button, Notice, Panel } from '@/design'
import { cn } from '@/lib/utils'
import { cambios, obligaARehacer, type Accion, type Marcas, type Propuesta } from '../../../../supabase/functions/_shared/propuesta'

/** El repaso de lo marcado y qué tiene que hacer Claude con ello. */
export function Responder({ open, onOpenChange, p, m, previa, texto, guardar }: {
  open: boolean; onOpenChange: (v: boolean) => void; p: Propuesta; m: Marcas; previa: Accion | null
  texto: (a: Accion) => string; guardar: (a: Accion) => Promise<unknown>
}) {
  const forzada = obligaARehacer(p, m)
  const [elige, setElige] = useState<Accion>(previa ?? 'crear')
  const [enviando, setEnviando] = useState(false)
  const accion = forzada ? 'rehacer' : elige
  const lista = cambios(p, m)
  const sinResponder = p.preguntas.filter(q => !m.preguntas[q.id]?.trim()).length

  async function responder() {
    setEnviando(true)
    // Se copia antes de guardar: tras una espera, Safari ya no deja.
    const copiado = await navigator.clipboard.writeText(texto(accion)).then(() => true, () => false)
    try {
      await guardar(accion)
      if (copiado) toast.success('Respuesta copiada. Pégala en Claude.')
      else toast.success('Respuesta guardada. No se ha podido copiar: dile a Claude que lea tu respuesta a la propuesta.')
      onOpenChange(false)
    } catch (e) {
      toast.error((e as { message?: string } | null)?.message || 'No se ha podido guardar la respuesta')
    } finally { setEnviando(false) }
  }

  const opciones: { v: Accion; t: string; d: string }[] = [
    { v: 'crear', t: 'Crear el viaje', d: 'Claude aplica lo marcado y lo pasa al plan, con sus reservas, guía y audioguías.' },
    { v: 'rehacer', t: 'Pedir otra propuesta', d: 'Claude la rehace con lo marcado y la vuelves a ver aquí antes de crear nada.' },
  ]
  return (
    <Panel
      open={open} onOpenChange={onOpenChange} title="Responder a Claude"
      description={lista.length ? 'Esto es lo que le vas a decir. Lo demás, como lo recomienda.' : 'No has cambiado nada: aceptas todo lo recomendado.'}
      footer={<Button variant="primary" loading={enviando} onClick={responder}><Copy aria-hidden="true" />Copiar la respuesta</Button>}
    >
      <div className="space-y-5">
        {lista.length > 0 && <ul className="list-disc space-y-2 break-words pl-5 text-[0.9375rem] marker:text-muted-foreground">{lista.map((c, i) => <li key={i}>{c}</li>)}</ul>}
        {sinResponder > 0 && <Notice tone="warning">{sinResponder === 1 ? 'Queda una pregunta de Claude sin contestar.' : `Quedan ${sinResponder} preguntas de Claude sin contestar.`} Decidirá Claude.</Notice>}
        <fieldset className="space-y-2">
          <legend className="title-card mb-2">¿Qué hace ahora?</legend>
          {opciones.map(o => {
            const no = forzada && o.v === 'crear'
            return (
              <label key={o.v} className={cn('flex gap-3 rounded-xl border p-3.5', no ? 'opacity-55' : 'cursor-pointer', accion === o.v ? 'border-primary bg-primary-soft/40' : 'border-border')}>
                <input type="radio" name="accion" checked={accion === o.v} disabled={no} onChange={() => setElige(o.v)} className="mt-0.5 size-5 shrink-0 accent-primary" />
                <span><span className="block font-medium">{o.t}</span><span className="block text-sm text-muted-foreground">{o.d}</span></span>
              </label>
            )
          })}
        </fieldset>
        {forzada && <Notice tone="info">Has elegido otra ruta u otras fechas, y eso cambia todos los días. Claude tiene que rehacerla antes de crear el viaje.</Notice>}
      </div>
    </Panel>
  )
}
