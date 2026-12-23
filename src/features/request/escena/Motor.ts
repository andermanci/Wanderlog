import * as THREE from 'three'
import { Globo } from './Globo'
import { Isla } from './Isla'
import { amort, soltarMateriales, suave } from './util'
import { ESPACIO, type EstadoEscena } from './tipos'

interface Opciones {
  lienzo: HTMLCanvasElement
  etiqueta: HTMLElement
  /** Capa blanca que tapa el cambio del globo a la isla: «atravesar las nubes». */
  velo: HTMLElement
  /** «Reducir movimiento»: se pinta cada estado ya terminado, sin animar. */
  quieto: boolean
  ligero: boolean
  prisa: number
  alListo: () => void
  alFallar: () => void
}

export class Motor {
  private r: THREE.WebGLRenderer
  private globo: Globo
  private isla: Isla
  private estado: EstadoEscena | null = null
  /** 0 = globo · 1 = isla. A mitad de camino se cambia de escena, tapado por el velo. */
  private paso = 0
  private cuadro = 0
  private antes = 0
  private t = 0
  private ancho = 1
  private alto = 1
  private tapado = 0
  private bajo = 0
  private pixeles: number
  private lentos = 0
  private medidos = 0
  private vivo = true
  private fuera = false
  private soltarEventos: () => void
  private o: Opciones

  constructor(o: Opciones) {
    this.o = o
    this.r = new THREE.WebGLRenderer({ canvas: o.lienzo, antialias: true, powerPreference: 'high-performance' })
    this.r.toneMapping = THREE.NeutralToneMapping
    this.r.toneMappingExposure = 1
    this.r.shadowMap.enabled = true
    this.r.setClearColor(ESPACIO)
    this.pixeles = Math.min(window.devicePixelRatio || 1, o.ligero ? 1.75 : 2)
    this.r.setPixelRatio(this.pixeles)
    this.globo = new Globo(this.r, o.ligero, () => { if (this.vivo) { o.alListo(); this.pedir() } })
    this.isla = new Isla(o.ligero)

    const verOculto = () => { if (!document.hidden) { this.antes = 0; this.pedir() } }
    const perdido = (e: Event) => { e.preventDefault(); o.alFallar() }
    document.addEventListener('visibilitychange', verOculto)
    o.lienzo.addEventListener('webglcontextlost', perdido)
    const quitarArrastre = this.arrastrar(o.lienzo)
    this.soltarEventos = () => {
      document.removeEventListener('visibilitychange', verOculto)
      o.lienzo.removeEventListener('webglcontextlost', perdido)
      quitarArrastre()
    }
  }

  private arrastrar(c: HTMLCanvasElement) {
    let ult: { x: number; y: number } | null = null
    const abajo = (e: PointerEvent) => { ult = { x: e.clientX, y: e.clientY }; c.setPointerCapture(e.pointerId) }
    const mover = (e: PointerEvent) => {
      if (!ult) return
      const dx = (e.clientX - ult.x) / 260, dy = (e.clientY - ult.y) / 320
      ult = { x: e.clientX, y: e.clientY }
      const a = this.paso < 0.5 ? this.globo.arrastre : this.isla.arrastre
      a.x += dx
      a.y = THREE.MathUtils.clamp(a.y + dy, -0.9, 0.9)
      this.pedir()
    }
    const fin = () => { ult = null }
    c.addEventListener('pointerdown', abajo)
    c.addEventListener('pointermove', mover)
    c.addEventListener('pointerup', fin)
    c.addEventListener('pointercancel', fin)
    return () => {
      c.removeEventListener('pointerdown', abajo)
      c.removeEventListener('pointermove', mover)
      c.removeEventListener('pointerup', fin)
      c.removeEventListener('pointercancel', fin)
    }
  }

  poner(e: EstadoEscena) {
    const primera = !this.estado
    this.estado = e
    this.globo.poner(e)
    this.isla.poner(e)
    if (primera || this.o.quieto) this.paso = e.vista === 'isla' ? 1 : 0
    this.pedir()
  }

  /** `tapado`: píxeles que ocupa el panel a la derecha (en negativo, a la izquierda); la escena se centra en lo que queda.
   *  `bajo`: lo mismo con el texto que tapa por abajo. */
  medir(ancho: number, alto: number, tapado: number, bajo: number) {
    this.bajo = bajo
    if (ancho < 2 || alto < 2) return
    this.ancho = ancho
    this.alto = alto
    this.tapado = tapado
    this.r.setSize(ancho, alto, false)
    for (const s of [this.globo, this.isla]) {
      s.camara.aspect = ancho / alto
      s.aspecto = (ancho - Math.abs(tapado)) / alto
      s.camara.setViewOffset(ancho, alto, tapado / 2, bajo / 2, ancho, alto)
    }
    // Cambiar el tamaño borra el lienzo: se repinta ya, o se vería un parpadeo.
    if (this.antes) this.dibujar()
    this.pedir()
  }

  /** Fuera de la pantalla no se pinta: la batería es del que mira. */
  pausar(fuera: boolean) {
    this.fuera = fuera
    this.antes = 0
    this.pedir()
  }

  private pedir() {
    if (this.vivo && !this.fuera && !this.cuadro) this.cuadro = requestAnimationFrame(this.pintar)
  }

  private dibujar() {
    const s = this.paso < 0.5 ? this.globo : this.isla
    s.camara.updateProjectionMatrix()
    this.r.render(s.escena, s.camara)
  }

  private pintar = (ahora: number) => {
    this.cuadro = 0
    if (!this.vivo || this.fuera || !this.estado || document.hidden) return
    const real = this.antes ? (ahora - this.antes) / 1000 : 1 / 60
    this.antes = ahora
    const dt = Math.min(0.05, real)
    this.t += dt
    if (!this.o.quieto) this.vigilar(real)

    const meta = this.estado.vista === 'isla' ? 1 : 0
    const previo = this.paso
    this.paso = this.o.quieto ? meta : meta > this.paso ? Math.min(1, this.paso + dt * this.o.prisa / 1.9) : Math.max(0, this.paso - dt * this.o.prisa / 1.5)
    if (previo < 0.5 && this.paso >= 0.5) this.isla.colocarCamaraLejos()
    const enGlobo = this.paso < 0.5
    this.o.velo.style.opacity = String(this.o.quieto ? 0 : suave(0.2, 0.47, this.paso) * (1 - suave(0.53, 0.85, this.paso)))

    if (enGlobo) {
      this.globo.avanzar(dt, this.t, this.paso * 2, this.o.quieto)
    } else {
      this.isla.arrastre.x = amort(this.isla.arrastre.x, 0, 0.35, dt)
      this.isla.avanzar(dt, this.t, this.o.quieto)
    }
    this.dibujar()
    const p = enGlobo && this.paso < 0.05 ? this.globo.proyectarPin() : null
    const s = this.o.etiqueta.style
    s.opacity = p ? '1' : '0'
    if (p) s.transform = `translate(${((p.x + 1) / 2) * this.ancho}px, ${((1 - p.y) / 2) * this.alto}px)`

    if (!this.o.quieto) this.pedir()
  }

  /** Si el aparato no llega, se baja la resolución antes que la fluidez. */
  private vigilar(dt: number) {
    if (dt > 0.25) return
    this.medidos++
    if (dt > 0.03) this.lentos++
    if (this.medidos < 90) return
    if (this.lentos > 45 && this.pixeles > 0.8) {
      this.pixeles = Math.max(0.8, this.pixeles * 0.75)
      this.r.setPixelRatio(this.pixeles)
      this.medir(this.ancho, this.alto, this.tapado, this.bajo)
    }
    this.medidos = this.lentos = 0
  }

  destruir() {
    this.vivo = false
    cancelAnimationFrame(this.cuadro)
    this.soltarEventos()
    this.globo.destruir()
    this.isla.destruir()
    soltarMateriales()
    this.r.dispose()
  }
}
