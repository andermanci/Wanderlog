
/** Quién presta el servicio. null = falta el dato, y sale entre corchetes. */
export const TITULAR: Record<'nombre' | 'nif' | 'domicilio' | 'correo' | 'telefono' | 'pago' | 'hojas' | 'fecha', string | null> = {
  /** Nombre y apellidos, o razón social. */
  nombre: null,
  nif: null,
  domicilio: null,
  correo: null,
  telefono: null,
  /** Cómo se paga: «transferencia o Bizum». */
  pago: null,
  /** Dónde se piden las hojas de reclamaciones. */
  hojas: null,
  /** Desde cuándo valen estas condiciones: «1 de febrero de 2027». */
  fecha: null,
}
/** Cómo se dice que el precio lleva los impuestos. Depende de cómo se facture: lo tiene que decir la gestoría. */
export const IMPUESTOS: string | null = null

/** Ponerlo a true SOLO cuando un profesional haya revisado el texto de CondicionesPage. */
export const REVISADAS: boolean = false

/**
 * Mientras sea false, la página no existe en la web publicada (solo en local) y
 * no la enlaza nadie. Con true aparecen la página, el enlace de la portada y el
 * del mensaje del precio.
 */
export const PUBLICADAS = REVISADAS && IMPUESTOS !== null && Object.values(TITULAR).every(x => x !== null)

