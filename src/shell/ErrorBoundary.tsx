import { Component, type ReactNode } from 'react'
import { Compass, RotateCcw } from 'lucide-react'
import { Button, Empty } from '@/design'
import { esArchivoQueFalta, ponerseAlDia, puedePonerseAlDia } from '@/lib/versionVieja'
import { Arranque } from './guards'

interface Props { children: ReactNode }
interface State { hasError: boolean; actualizando: boolean }

// Red de seguridad: si algo falla, en vez de pantalla en blanco se dice claro
// y se ofrece reintentar. Si solo es que hay una versión nueva, se pone al día sola.
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, actualizando: false }

  static getDerivedStateFromError(): Partial<State> {
    return { hasError: true }
  }

  componentDidCatch(error: unknown) {
    console.error('Error capturado por ErrorBoundary:', error)
    if (esArchivoQueFalta(error) && puedePonerseAlDia()) {
      this.setState({ actualizando: true })
      void ponerseAlDia()
    }
  }

  render() {
    if (!this.state.hasError) return this.props.children
    if (this.state.actualizando) return <Arranque />
    return (
      <div className="grid min-h-dvh place-items-center bg-background p-6">
        <Empty
          bare
          icon={Compass}
          title="Algo ha fallado"
          description="Ha ocurrido un problema al mostrar esta pantalla. Tus datos están a salvo."
        >
          <Button variant="primary" onClick={() => window.location.reload()}>
            <RotateCcw /> Reintentar
          </Button>
        </Empty>
      </div>
    )
  }
}
