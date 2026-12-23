import { ArrowRight, Check, Quote } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Card } from '@/design'
import { useLinkAction } from '@/lib/queries/admin'
import { formatDate } from '@/lib/utils'
import type { ProposalLink } from '@/types/database'
import { cambios, conCliente, limpiarMarcas, total, type Propuesta } from '../../../../supabase/functions/_shared/propuesta'
import { useEligiendo } from './contexto'
import { euros } from './formato'

/** Lo que ha contestado el cliente. No llega a Claude hasta que se pasa a la selección propia. */
export function RespuestaCliente({ p, nombre, id, enlace, ir }: { p: Propuesta; nombre: string; id: string; enlace: ProposalLink; ir: (paso: string) => void }) {
  const { marcar } = useEligiendo(), accion = useLinkAction(id)
  const suyas = limpiarMarcas(enlace.marcas), lista = cambios(p, { ...suyas, general: '' })
  function pasar() {
    marcar(mias => conCliente(p, mias, suyas))
    accion.mutate({ hacer: 'pasada' }, { onSuccess: () => { toast.success('Pasado a tu selección. Repásalo antes de dárselo a Claude.'); ir('final') } })
  }
  return (
    <>
      <header className="mb-6">
        <h1 tabIndex={-1} className="break-words font-serif text-[2rem] font-medium leading-[1.08] tracking-tight outline-none lg:text-4xl">Lo que ha elegido {nombre}</h1>
        <p className="mt-2 text-[1.0625rem] leading-relaxed text-muted-foreground">Contestó el {formatDate(enlace.enviada_at!, "d 'de' MMMM, HH:mm")}. Con lo suyo, el viaje sale por {euros(total(p, suyas))}.</p>
      </header>
      {suyas.general.trim() && <Card className="mb-4 flex gap-3.5"><Quote className="mt-1 size-5 shrink-0 text-accent-foreground" aria-hidden="true" /><p className="min-w-0 whitespace-pre-wrap break-words text-[1.0625rem] leading-relaxed">{suyas.general.trim()}</p></Card>}
      <Card>
        {lista.length
          ? <ul className="space-y-3 break-words">{lista.map((c, i) => <li key={i} className="flex gap-3"><Check className="mt-1 size-4.5 shrink-0 text-accent-foreground" aria-hidden="true" /><span className="min-w-0">{c}</span></li>)}</ul>
          : <p>{suyas.general.trim() ? 'En lo demás, acepta lo recomendado.' : 'Acepta todo lo recomendado.'}</p>}
      </Card>
      <Button variant="primary" size="lg" block className="mt-6" loading={accion.isPending} onClick={pasar}>Pasarlo a mi selección<ArrowRight aria-hidden="true" /></Button>
      <p className="mt-3 text-center text-sm text-muted-foreground">Donde no coincidáis, gana lo suyo. Después puedes cambiar lo que quieras. Claude todavía no lo ve.</p>
    </>
  )
}
