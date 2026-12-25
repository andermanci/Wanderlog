import { formatDate } from '@/lib/utils'
import { partir, type Aviso } from '../../../../supabase/functions/_shared/propuesta'

/** Un aviso del comprobador, dicho en una frase y con lo técnico aparte. */
export function avisoSencillo(a: Aviso): { titulo: string; detalle: string } {
  const si = /^Si se elige «(.+?)»: (.+)$/s.exec(a.texto), texto = si ? si[2] : a.texto
  const rodeo = /^Se da un rodeo: ([\d.]+) km, y en este orden serían ([\d.]+): (.+?)\.?$/s.exec(texto)
  const x = rodeo
    ? { titulo: `Se da un rodeo de ${(Number(rodeo[1]) - Number(rodeo[2])).toFixed(1).replace('.', ',')} km`, detalle: `Sería más corto en este orden: ${rodeo[3]}.` }
    : partir(texto)
  const dia = a.fecha ? `${formatDate(a.fecha, 'EEE d')}: ` : ''
  return { titulo: `${dia}${x.titulo[0].toLowerCase()}${x.titulo.slice(1)}${si ? `, solo si se elige «${si[1]}»` : ''}`.replace(/^./, c => c.toUpperCase()), detalle: x.detalle }
}
