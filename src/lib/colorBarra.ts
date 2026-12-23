import { useEffect } from 'react'

/**
 * Tiñe la barra del navegador en las pantallas públicas. Android lee
 * `theme-color`; Safari, el fondo del <body> (y lo que haya pegado arriba).
 * `arriba` null: el fondo normal de la página. `pagina`: también lo de debajo.
 */
export function useColorBarra(arriba: string | null, pagina = false) {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    const antes = meta?.content, fondo = document.body.style.backgroundColor
    if (meta) meta.content = arriba ?? getComputedStyle(document.documentElement).getPropertyValue('--background').trim()
    if (pagina && arriba) document.body.style.backgroundColor = arriba
    return () => {
      if (meta && antes !== undefined) meta.content = antes
      document.body.style.backgroundColor = fondo
    }
  }, [arriba, pagina])
}
