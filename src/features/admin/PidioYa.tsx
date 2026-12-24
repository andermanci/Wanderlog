import { Button, Panel } from '@/design'
import { useDeal } from '@/lib/queries/admin'
import type { AdminRequest } from '@/types/database'
import { cobro } from './solicitudes'

/** Al apuntar el sí, o para corregirlo: ¿pidió por escrito empezar sin esperar a los 14 días? */
export function PidioYa({ s, open, onOpenChange }: { s: AdminRequest; open: boolean; onOpenChange: (x: boolean) => void }) {
  const apuntar = useDeal(s.id), { precio } = cobro(s)
  const guardar = (p_ya: boolean) => apuntar.mutate(
    { p_ya, ...(!s.acepto_at && { p_hito: 'acepto' as const, p_precio: precio }) },
    { onSuccess: () => onOpenChange(false) },
  )
  return (
    <Panel open={open} onOpenChange={onOpenChange} title="¿Ha pedido empezar ya?" description="Mira si su respuesta lleva la frase del mensaje, o algo que diga lo mismo.">
      <div className="space-y-5">
        <blockquote className="border-l-2 border-primary pl-4 text-muted-foreground">«Os pido que empecéis sin esperar a que pasen los 14 días. Sé que, si desisto después, pagaré la parte del trabajo que ya esté hecha…»</blockquote>
        <p className="text-[0.9375rem]">Un «sí» a secas no vale: si empezáis antes y se echa atrás, no podríais cobrarle lo hecho. Guarda su respuesta.</p>
        <div className="flex flex-col gap-2">
          <Button variant="primary" disabled={apuntar.isPending} onClick={() => guardar(true)}>Sí, lo ha pedido</Button>
          <Button variant="outline" disabled={apuntar.isPending} onClick={() => guardar(false)}>No, esperamos 14 días</Button>
        </div>
      </div>
    </Panel>
  )
}
