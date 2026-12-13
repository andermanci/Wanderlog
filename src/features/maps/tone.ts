import { useEffect, useState } from 'react'
import { toneColor } from '@/design'

// El mapa pinta las líneas en un lienzo y no entiende `oklch(...)`, que es lo
// que valen los tokens. Se pinta un píxel con ese color y se lee: así sale en
// hexadecimal sea cual sea el formato de partida. (Leer `fillStyle` no basta:
// los navegadores actuales devuelven el mismo `oklch` que se les dio.)
function toHex(color: string): string {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!ctx) return '#bf4d22'
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return `#${[r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')}`
}

/** El hexadecimal de un tono en este momento (sin seguir los cambios de tema). */
export const toneHex = (tone: string): string => toHex(toneColor(tone))

/**
 * Color real de un tono del sistema de diseño, para lo que no es DOM (la línea
 * del recorrido). Se recalcula si cambia el tema claro/oscuro.
 */
export function useToneHex(tone: string): string {
  const [hex, setHex] = useState(() => toHex(toneColor(tone)))
  useEffect(() => {
    const update = () => setHex(toHex(toneColor(tone)))
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', update)
    const mo = new MutationObserver(update)
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] })
    return () => { mq.removeEventListener('change', update); mo.disconnect() }
  }, [tone])
  return hex
}
