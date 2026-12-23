import type { AdminRequest } from '@/types/database'
import { resumenGrupo, textoDestino, textoFechas } from '../../../supabase/functions/_shared/tripRequest'
import { euros } from './propuesta/formato'

export const saludo = (nombre: string) => `Hola, ${nombre.trim().split(/\s+/)[0]}:`

/** Abre el programa de correo con el mensaje escrito. Lo envía quien administra, no la web. */
export const correoA = (correo: string, asunto: string, cuerpo = '') =>
  `mailto:${encodeURIComponent(correo)}?subject=${encodeURIComponent(asunto)}${cuerpo && `&body=${encodeURIComponent(cuerpo.replace(/\n/g, '\r\n'))}`}`

/** Al aceptar: qué hemos entendido, cuánto cuesta y cómo sigue. Sin plazos: no nos comprometemos a ninguno. */
export function mensajeAceptar(s: Pick<AdminRequest, 'nombre' | 'answers'>, precio: number): string {
  const r = s.answers
  return `${saludo(s.nombre)}

Gracias por contarnos tu viaje. Nos encantaría prepararlo.

Esto es lo que hemos entendido:
- Destino: ${textoDestino(r)}
- Fechas: ${textoFechas(r)}
- Grupo: ${resumenGrupo(r)}

Prepararlo cuesta ${euros(precio)} en total. Incluye una propuesta para que elijas, el plan día a día en el móvil con su mapa, las audioguías de las visitas principales y los enlaces para reservar. No incluye los vuelos, el alojamiento ni las entradas: los pagas tú a cada empresa.

Cómo seguimos:
1. Si te encaja, contéstanos que sí y te decimos cómo pagar la primera mitad.
2. Te mandamos una propuesta con la ruta, los hoteles y los precios. Eliges lo que más te guste y nos dices qué cambiarías.
3. Con lo que elijas, cerramos el viaje. La otra mitad la pagas cuando te lo entreguemos.

Si algo no es así o tienes dudas, contéstanos y lo vemos. Hasta que nos digas que sí, no pagas nada.`
}
