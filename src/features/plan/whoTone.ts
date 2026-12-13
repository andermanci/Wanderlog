import type { Tone } from '@/design'
import type { Traveler } from '@/types/database'

// Cada viajero lleva siempre el mismo color (por su posición en el viaje), para
// reconocerlo de un vistazo en la tarjeta, en la rama y en el mapa.
const TONES: Tone[] = ['info', 'restaurant', 'place', 'success', 'flight', 'cafe', 'shop', 'hotel']
export const travelerTone = (travelers: Pick<Traveler, 'id'>[], id: string): Tone =>
  TONES[Math.max(0, travelers.findIndex(t => t.id === id)) % TONES.length]
