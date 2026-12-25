import { toast } from 'sonner'
import { Copy, Headphones } from 'lucide-react'
import { Button } from '@/design'
import { useAudiosDelViaje } from '@/lib/queries/audioguides'

/** Antes de entregar: ¿tienen voz las audioguías? Claude deja los guiones y espera el visto bueno, porque la voz cuesta dinero. */
export function AudiosPendientes({ viaje }: { viaje: string }) {
  const { data, isError } = useAudiosDelViaje(viaje)
  if (isError) return <p className="w-full text-sm text-destructive">No se ha podido mirar si las audioguías tienen voz.</p>
  if (!data) return null
  const { total, sinVoz } = data
  const copiar = () => navigator.clipboard.writeText(total
    ? `Doy por bueno el plan del viaje ${viaje}. Genera la voz de las audioguías que aún no la tienen con generar_audio, y dime si alguna falla. No cambies nada más.`
    : `El viaje ${viaje} no tiene audioguías y van incluidas en el precio. Escribe con crear_audioguia una para cada visita principal, una o dos por día, solo con datos comprobados. No generes la voz todavía: dime cuántas son y espera a que te confirme. No cambies nada más.`,
  ).then(() => { toast.success('Copiado. Pégalo en Claude.') }, () => { toast.error('No se ha podido copiar') })
  if (total && !sinVoz) return <p className="flex w-full items-center gap-2 text-[0.9375rem] text-muted-foreground"><Headphones className="size-4.5 shrink-0" aria-hidden="true" />{total === 1 ? 'La audioguía ya tiene voz.' : `Las ${total} audioguías ya tienen voz.`}</p>
  return (
    <div className="w-full rounded-2xl bg-sunken p-4">
      <p className="flex items-start gap-2.5 font-medium"><Headphones className="mt-0.5 size-5 shrink-0 text-accent-foreground" aria-hidden="true" />{!total ? 'No tiene audioguías' : sinVoz === total ? 'Las audioguías no tienen voz' : `${sinVoz} de ${total} audioguías sin voz`}</p>
      <p className="mt-1.5 text-[0.9375rem] text-muted-foreground">{total ? 'Claude ha dejado los guiones. Cuando des el plan por bueno, pídele la voz: si luego cambia el plan, habría que pagarla otra vez.' : 'Van incluidas en el precio. Pídeselas a Claude antes de entregarlo.'}</p>
      <Button variant="outline" size="sm" className="mt-3 h-auto min-h-9 max-w-full whitespace-normal py-1.5" onClick={copiar}><Copy aria-hidden="true" />{total ? 'Copiar: genera la voz' : 'Copiar: escribe las audioguías'}</Button>
    </div>
  )
}
