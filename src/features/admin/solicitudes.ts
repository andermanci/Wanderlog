import type { Tone } from '@/design'
import type { RequestStatus } from '@/types/database'

export const ESTADOS: Record<RequestStatus, { label: string; tone: Tone }> = {
  nueva: { label: 'Nueva', tone: 'primary' },
  aceptada: { label: 'Aceptada', tone: 'info' },
  en_revision: { label: 'En revisión', tone: 'warning' },
  entregada: { label: 'Entregada', tone: 'success' },
  descartada: { label: 'Descartada', tone: 'neutral' },
}
