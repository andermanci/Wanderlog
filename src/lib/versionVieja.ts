// Al publicar una versión nueva, los archivos de la anterior desaparecen del
// servidor. Quien tenía la app guardada en el navegador arranca con la vieja y,
// si abre una pantalla que no estaba descargada (la portada, el formulario),
// pide un archivo que ya no existe. No hay nada roto: basta con ponerse al día.

const CLAVE = 'wanderlog-puesta-al-dia'
const ESPERA_ENTRE_INTENTOS = 60_000

/** ¿El fallo es que no se ha podido cargar un trozo de la app? (Cada navegador lo dice a su manera.) */
export function esArchivoQueFalta(error: unknown): boolean {
  const m = error instanceof Error ? error.message : String(error)
  return /dynamically imported module|importing a module script failed|unable to preload|valid javascript mime type/i.test(m)
}

/** Una vez por minuto como mucho: si recargar no lo arregla, se enseña el error en vez de entrar en bucle. */
export function puedePonerseAlDia(ahora = Date.now()): boolean {
  if (!navigator.onLine) return false
  try {
    if (ahora - Number(sessionStorage.getItem(CLAVE) ?? 0) < ESPERA_ENTRE_INTENTOS) return false
    sessionStorage.setItem(CLAVE, String(ahora))
    return true
  } catch {
    return false // sin sitio donde apuntarlo no se puede evitar el bucle
  }
}

/** Espera a que mande la versión nueva (si no, la recarga volvería a servir la vieja) y recarga. */
export async function ponerseAlDia(): Promise<void> {
  try {
    const sw = navigator.serviceWorker
    const reg = await sw?.getRegistration()
    if (reg) {
      const cambio = new Promise<void>(ok => sw.addEventListener('controllerchange', () => ok(), { once: true }))
      const limite = new Promise<void>(ok => setTimeout(ok, 12_000))
      await Promise.race([reg.update(), limite])
      if (reg.installing || reg.waiting) await Promise.race([cambio, limite])
    }
  } catch { /* se recarga igualmente */ }
  window.location.reload()
}
