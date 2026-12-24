import { destinoPorNombre } from '@/features/request/destinos'
import type { AdminRequest } from '@/types/database'
import { resumenGrupo, textoDestino, textoFechas } from '../../../supabase/functions/_shared/tripRequest'
import { RONDAS } from '../../../supabase/functions/_shared/tarifa'
import { euros } from './propuesta/formato'

export const saludo = (nombre: string) => `Hola, ${nombre.trim().split(/\s+/)[0]}:`

/** Abre el programa de correo con el mensaje escrito. Lo envía quien administra, no la web. */
export const correoA = (correo: string, asunto: string, cuerpo = '') =>
  `mailto:${encodeURIComponent(correo)}?subject=${encodeURIComponent(asunto)}${cuerpo && `&body=${encodeURIComponent(cuerpo.replace(/\n/g, '\r\n'))}`}`

/**
 * El derecho a echarse atrás (arts. 97, 98.8, 102 y 108 de la ley de consumidores). Sin esta información el plazo
 * pasa a doce meses, y sin la frase del cliente no se puede cobrar nada de lo hecho si desiste.
 */
const desistir = (viaje: string, condiciones?: string) => `

Tu derecho a echarte atrás:
Tienes 14 días naturales desde que nos digas que sí para desistir, sin dar motivos. Basta con que nos lo escribas antes de que acaben, por ejemplo así: «Desisto del contrato para preparar mi viaje (${viaje}), encargado el [fecha]», con tu nombre, tu domicilio y la fecha. Te devolveremos lo que corresponda en un máximo de 14 días, por el mismo medio con el que pagaste.

Normalmente esperamos a que pase ese plazo para empezar. Si prefieres que empecemos ya, copia esta frase en tu respuesta:

«Sí, quiero el viaje${condiciones ? ' y acepto las condiciones' : ''}. Os pido que empecéis sin esperar a que pasen los 14 días. Sé que, si desisto después, pagaré la parte del trabajo que ya esté hecha, y que cuando me entreguéis el viaje completo ya no podré desistir.»

La propuesta entregada cuenta como la mitad del trabajo.${condiciones ? `

Las condiciones completas están aquí: ${condiciones}` : ''}`

/** Al aceptar: qué hemos entendido, cuánto cuesta y cómo sigue. `condiciones` es su dirección, si están publicadas. Sin plazos: no nos comprometemos a ninguno. */
export function mensajeAceptar(s: Pick<AdminRequest, 'nombre' | 'answers'>, precio: number, condiciones?: string): string {
  const r = s.answers, gratis = precio === 0
  return `${saludo(s.nombre)}

Gracias por contarnos tu viaje. Nos encantaría prepararlo.

Esto es lo que hemos entendido:
- Destino: ${textoDestino(r)}
- Fechas: ${textoFechas(r)}
- Grupo: ${resumenGrupo(r)}

${gratis ? 'Esta vez no te cobramos por prepararlo.' : `Prepararlo cuesta ${euros(precio)} en total.`} Incluye una propuesta para que elijas, ${RONDAS === 2 ? 'dos' : RONDAS} rondas de cambios, el plan día a día en el móvil con su mapa, las audioguías de las visitas principales y los enlaces para reservar. No incluye los vuelos, el alojamiento ni las entradas: los pagas tú a cada empresa.

Cómo seguimos:
1. Si te encaja, contéstanos que sí${gratis ? ' y empezamos' : ' y te decimos cómo pagar la primera mitad'}.
2. Te mandamos una propuesta con la ruta, los hoteles y los precios. Eliges lo que más te guste y nos dices qué cambiarías. Cada ronda es una lista con todos los cambios que quieras, así que mejor júntalos. Si después hicieran falta más, lo hablaríamos antes contigo.
3. Con lo que elijas, cerramos el viaje${gratis ? ' y te lo entregamos' : '. La otra mitad la pagas cuando te lo entreguemos'}.${gratis ? '' : desistir(textoDestino(r), condiciones)}

Si algo no es así o tienes dudas, contéstanos y lo vemos.${gratis ? '' : ' Hasta que nos digas que sí, no pagas nada.'}`
}

/** A la vuelta: qué tal ha ido y si podemos publicar su opinión. Sin permiso expreso no se publica nada. */
export function mensajeOpinion(s: Pick<AdminRequest, 'nombre' | 'answers'>): string {
  // Solo un sitio de nuestra lista: «el viaje a algo de playa» quedaría raro.
  const d = s.answers.destinoModo === 'sorpresa' ? null : destinoPorNombre(s.answers.destino)
  return `${saludo(s.nombre)}

¿Qué tal ha ido el viaje${d ? ` a ${d.nombre}` : ''}? Nos encantaría saberlo. Con unas pocas frases nos vale:

1. ¿Qué es lo que más te ha gustado?
2. ¿Qué cambiarías o qué has echado en falta?
3. ¿Se lo recomendarías a alguien? ¿Por qué?

Si algo no ha ido bien, cuéntanoslo también: nos ayuda a hacerlo mejor.

Y una pregunta más: ¿podemos poner tu opinión en nuestra web, con tu nombre de pila y el destino? Dinos sí o no, o si prefieres que salga sin tu nombre. Sin tu permiso no publicaremos nada.

Gracias por confiar en nosotros.`
}
