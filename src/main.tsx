import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './design/tokens.css'
import App from './App.tsx'
import { initA11y } from './store/a11yStore'

// Aplica tema y tamaño de texto antes del primer render (evita parpadeo).
initA11y()

// Supabase Auth monta la dirección de la pantalla de permiso pegando la Site
// URL (que acaba en «/») y la ruta («/oauth/consent»): llega como
// «//oauth/consent». Se deja en una sola barra antes de que arranque el router.
if (/^\/{2,}/.test(window.location.pathname)) {
  window.history.replaceState(null, '', window.location.pathname.replace(/^\/+/, '/') + window.location.search + window.location.hash)
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
