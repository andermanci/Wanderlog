import { useId, useState } from 'react'
import { MapPin, Search } from 'lucide-react'
import { Input } from '@/design'
import { cn } from '@/lib/utils'
import { buscarDestinos, type Destino } from './destinos'

interface Props {
  valor: string
  onChange: (texto: string) => void
  etiqueta: string
  placeholder: string
  grande?: boolean
}

/** Campo con sugerencias. Lo que se escriba vale, esté o no en la lista. */
export function BuscadorDestino({ valor, onChange, etiqueta, placeholder, grande }: Props) {
  const id = useId()
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(-1)
  const lista = abierto ? buscarDestinos(valor) : []
  const visible = lista.length > 0 && !(lista.length === 1 && lista[0].nombre === valor)

  function elegir(d: Destino) {
    onChange(d.nombre)
    setAbierto(false)
    setActivo(-1)
  }

  return (
    <div className="relative">
      <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 z-10 size-5 -translate-y-1/2 text-muted-foreground" />
      <Input
        role="combobox"
        aria-label={etiqueta}
        aria-expanded={visible}
        aria-controls={id}
        aria-autocomplete="list"
        aria-activedescendant={visible && activo >= 0 ? `${id}-${activo}` : undefined}
        autoComplete="off"
        enterKeyHint="done"
        maxLength={120}
        placeholder={placeholder}
        value={valor}
        className={cn('pl-12', grande && 'h-14 rounded-2xl text-lg shadow-card')}
        onChange={e => { onChange(e.target.value); setAbierto(true); setActivo(-1) }}
        onFocus={() => setAbierto(true)}
        onBlur={() => setAbierto(false)}
        onKeyDown={e => {
          if (!visible) return
          if (e.key === 'ArrowDown') { e.preventDefault(); setActivo(a => (a + 1) % lista.length) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActivo(a => (a <= 0 ? lista.length : a) - 1) }
          else if (e.key === 'Enter' && activo >= 0) { e.preventDefault(); elegir(lista[activo]) }
          else if (e.key === 'Escape') setAbierto(false)
        }}
      />
      {visible && (
        <ul id={id} role="listbox" aria-label="Sugerencias" className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-border bg-popover p-1.5 shadow-float animate-pop-in">
          {lista.map((d, i) => (
            <li
              key={`${d.nombre}-${d.pais}`}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === activo}
              // mousedown y no click: el campo pierde el foco antes del click y la lista ya no estaría.
              onMouseDown={e => { e.preventDefault(); elegir(d) }}
              className={cn('flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-2', i === activo ? 'bg-secondary' : 'hover:bg-secondary/70')}
            >
              <MapPin className="size-4.5 shrink-0 text-primary" aria-hidden="true" />
              <span className="min-w-0 truncate"><span className="font-medium">{d.nombre}</span>{d.pais && <span className="text-muted-foreground"> · {d.pais}</span>}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
