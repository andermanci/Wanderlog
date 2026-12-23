import { Component, type ReactNode } from 'react'

/** Si la escena falla (sin WebGL, sin memoria), se queda la foto y el formulario sigue. */
export class SinEscena extends Component<{ children: ReactNode; alFallar: () => void }, { roto: boolean }> {
  state = { roto: false }
  static getDerivedStateFromError() { return { roto: true } }
  componentDidCatch() { this.props.alFallar() }
  render() { return this.state.roto ? null : this.props.children }
}
