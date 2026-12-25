import { Minus, Plus } from 'lucide-react'
import { IconButton } from '@/design'
import { useRounds, useSetRounds } from '@/lib/queries/admin'
import { cn } from '@/lib/utils'
import { RONDAS } from '../../../supabase/functions/_shared/tarifa'

/** Por qué ronda de cambios van. Se cuenta sola; los botones son para lo que llega por fuera del enlace. */
export function Rondas({ id }: { id: string }) {
  const { data: n } = useRounds(id), poner = useSetRounds(id)
  if (n === undefined || n === null) return null
  return (
    <div className="w-full border-t border-border pt-4">
      <div className="flex items-center justify-between gap-3">
        <p className={cn('font-medium', n > RONDAS && 'text-destructive')}>Rondas de cambios: {n} de {RONDAS}</p>
        <div className="flex gap-1.5">
          <IconButton label="Quitar una ronda" variant="outline" disabled={!n || poner.isPending} onClick={() => poner.mutate(n - 1)}><Minus aria-hidden="true" /></IconButton>
          <IconButton label="Añadir una ronda" variant="outline" disabled={n >= 20 || poner.isPending} onClick={() => poner.mutate(n + 1)}><Plus aria-hidden="true" /></IconButton>
        </div>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {n > RONDAS ? 'Ya no entran en el precio: esta se cobra aparte, si lo habéis acordado.'
          : n === RONDAS ? 'Ya no quedan. Antes de hacer más cambios, acuerda el precio con el cliente.'
            : 'Suma sola cuando el cliente contesta en su enlace y pides otra propuesta. Añade las que lleguen por correo y quita las que sean por un error vuestro.'}
      </p>
    </div>
  )
}
