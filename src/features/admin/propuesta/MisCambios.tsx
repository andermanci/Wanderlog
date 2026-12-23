import { useState } from 'react'
import { toast } from 'sonner'
import { Check, Copy, MessageSquareText } from 'lucide-react'
import { Button, Notice, Panel, Textarea } from '@/design'
import { cambios, type Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import { fraseRevisar } from '../../../../supabase/functions/_shared/encargo'
import { useEligiendo } from './contexto'

/** Siempre a mano: pedir algo para el viaje entero, ver todo lo cambiado y cómo decírselo a Claude. */
export function MisCambios({ p, id, respondida, error, asegurar }: { p: Propuesta; id?: string; respondida?: boolean; error: boolean; asegurar: () => Promise<unknown> }) {
  const { m, marcar, cerrada, cliente } = useEligiendo()
  const [abierto, setAbierto] = useState(false), [copiando, setCopiando] = useState(false)
  // Lo general ya se ve en su campo.
  const lista = cambios(p, { ...m, general: '' }), n = lista.length + (m.general.trim() ? 1 : 0)
  async function copiar() {
    if (!id) return
    setCopiando(true)
    const copiado = await navigator.clipboard.writeText(fraseRevisar(id)).then(() => true, () => false)
    try {
      await asegurar()
      if (copiado) toast.success('Copiado. Pégalo en el chat de Claude.')
      else toast.error('No se ha podido copiar. Selecciona la frase y cópiala a mano.')
    } catch { toast.error('No se han podido guardar los últimos cambios') } finally { setCopiando(false) }
  }
  return (
    <>
      <Button variant="secondary" size="sm" className="shrink-0" onClick={() => setAbierto(true)} aria-label={`Pedir cambios${n ? `. ${n} hasta ahora` : ''}`}>
        <MessageSquareText aria-hidden="true" /><span className="hidden sm:inline">Pedir cambios</span>
        {n > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold tabular-nums text-primary-foreground">{n}</span>}
      </Button>
      <Panel open={abierto} onOpenChange={setAbierto} title="Pedir cambios" description={cliente ? 'Se guarda solo. Nos llega cuando lo envías en el repaso.' : 'Se guarda solo. Claude lo lee desde el conector.'}>
        <div className="space-y-8">
          <section>
            <label htmlFor="cambio-general" className="mb-2 block font-medium">Para todo el viaje</label>
            <Textarea id="cambio-general" rows={4} maxLength={5000} disabled={cerrada} value={m.general} placeholder="P. ej. «menos templos y más playa», «un día libre a mitad de viaje»" onChange={e => { const general = e.target.value; marcar(() => ({ general })) }} />
            {error && <p role="alert" className="mt-2 text-sm text-destructive">No se ha guardado. Reinténtalo desde la cabecera.</p>}
          </section>
          <section>
            <h3 className="title-card">Lo que has cambiado</h3>
            {lista.length
              ? <ul className="mt-3 space-y-2.5 break-words text-[0.9375rem]">{lista.map((c, i) => <li key={i} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0 text-accent-foreground" aria-hidden="true" /><span className="min-w-0">{c}</span></li>)}</ul>
              : <p className="mt-2 text-sm text-muted-foreground">Nada todavía. En cada paso puedes elegir otra opción o escribir qué cambiarías.</p>}
          </section>
          {!cerrada && id && (respondida
            ? <Notice tone="success" icon={Check} title="Ya has respondido">Claude tiene tu respuesta. Si cambias algo más, vuelve a responder en el repaso.</Notice>
            : n > 0 && (
              <section className="rounded-2xl bg-sunken p-4">
                <h3 className="title-card">Que Claude lo revise</h3>
                <p className="mt-1 text-sm text-muted-foreground">Pega esto en su chat. Leerá todo lo de arriba y te dejará aquí la propuesta adaptada, sin crear el viaje.</p>
                <p className="my-3 break-words rounded-xl bg-card p-3 text-sm">{fraseRevisar(id)}</p>
                <Button variant="primary" block loading={copiando} onClick={copiar}><Copy aria-hidden="true" />Copiar</Button>
              </section>
            ))}
        </div>
      </Panel>
    </>
  )
}
