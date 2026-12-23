import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { amort, azar, crearAvion, malla, mat, soltar, suave } from './util'
import type { Encuadre, Estacion, EstadoEscena } from './tipos'

// La isla en miniatura. Todo está modelado aquí, sin archivos: cada respuesta
// del formulario hace crecer (o encoger) una pieza.

const borde = (a: number) => 4.35 + 0.22 * Math.sin(3 * a + 1) + 0.16 * Math.sin(5 * a + 2.3)
/** Hasta dónde llega la hierba (proporción del borde): delante queda playa. */
const hierbaHasta = (a: number) => {
  let d = Math.abs(a - 1.05)
  if (d > Math.PI) d = 2 * Math.PI - d
  return 0.9 - 0.2 * Math.exp(-Math.pow(d / 0.5, 2))
}
function altura(x: number, z: number): number {
  const r = Math.hypot(x, z), e = r / borde(Math.atan2(z, x))
  return 0.46 * (1 - suave(0.62, 1.02, e)) - 0.35 * suave(0.98, 1.25, e) + 0.03 * Math.sin(x * 1.7) * Math.cos(z * 1.4) * (1 - suave(0.7, 1, e))
}
const suelo = (x: number, z: number) => altura(x, z) + 0.05

const caja = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, r = 0.03) =>
  malla(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y + h / 2, z)
const cil = (r1: number, r2: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, lados = 16) =>
  malla(new THREE.CylinderGeometry(r1, r2, h, lados), m, x, y + h / 2, z)
const liso = (c: string, extra?: THREE.MeshStandardMaterialParameters) => mat(c, { flatShading: false, ...extra })

const ESTACIONES: Record<Estacion, { hierba: string; copas: string[]; cielo: [string, string]; sol: string; mota: string }> = {
  primavera: { hierba: '#8fbf62', copas: ['#f3a9bd', '#f7c6d0', '#7fb45c'], cielo: ['#8cc7e8', '#fde8e4'], sol: '#fff0dc', mota: '#ffc9d6' },
  verano: { hierba: '#79b356', copas: ['#4f9a52', '#66ab4e', '#3f8a58'], cielo: ['#5fb4e6', '#fff0d2'], sol: '#fff0cf', mota: '#fff3c4' },
  otono: { hierba: '#b3a653', copas: ['#d9702c', '#e59b38', '#b8472a'], cielo: ['#8fb3cf', '#fbd9b0'], sol: '#ffdcae', mota: '#e0803a' },
  invierno: { hierba: '#eef3f6', copas: ['#dfeaf0', '#f6fafc', '#b9d3cf'], cielo: ['#9fbfd8', '#eef3f8'], sol: '#eef4ff', mota: '#ffffff' },
}
const NOCHE_CIELO: [string, string] = ['#1c2350', '#d98a78']

/** Punto redondo de bordes suaves, para la nieve y los pétalos. */
function redonda(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(16, 16, 6, 16, 16, 15)
  g.addColorStop(0, '#fff')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 32, 32)
  return new THREE.CanvasTexture(c)
}

interface Pieza { g: THREE.Group; quiere: number; v: number; vel: number; retraso: number }
interface Persona { g: THREE.Group; fase: number; v: number; quiere: number }

const ENCUADRES: Record<Encuadre, { ojo: [number, number, number]; mira: [number, number, number] }> = {
  general: { ojo: [0, 8.2, 19], mira: [0, 0.45, 0] },
  grupo: { ojo: [1.2, 4.3, 9.4], mira: [0, 0.6, 0.7] },
  alojamiento: { ojo: [-1.8, 3.6, 8.2], mira: [0, 1, -1.1] },
  camino: { ojo: [0.4, 8.4, 11.2], mira: [0, 0.35, 0.3] },
  mesa: { ojo: [-0.7, 3.2, 7.6], mira: [0.6, 0.75, 0.2] },
}
const ELIPSE = { x: 0, z: 0.75, a: 2.55, b: 1.45 }
const enCamino = (u: number, fuera = 0) => {
  const t = u * Math.PI * 2
  return { x: ELIPSE.x + Math.cos(t) * (ELIPSE.a + fuera), z: ELIPSE.z + Math.sin(t) * (ELIPSE.b + fuera) }
}

export class Isla {
  escena = new THREE.Scene()
  camara = new THREE.PerspectiveCamera(30, 1, 0.1, 120)
  aspecto = 1
  arrastre = { x: 0, y: 0 }
  private mundo = new THREE.Group()
  private piezas = new Map<string, Pieza>()
  private personas: Persona[] = []
  private estado: EstadoEscena | null = null
  private animar: ((t: number, dt: number) => void)[] = []
  private hierba = new THREE.MeshStandardMaterial({ color: ESTACIONES.verano.hierba, roughness: 0.95, flatShading: true })
  private copas = [0, 1, 2].map(i => new THREE.MeshStandardMaterial({ color: ESTACIONES.verano.copas[i], roughness: 0.9, flatShading: true }))
  private ventana = new THREE.MeshStandardMaterial({ color: '#8fb9cc', roughness: 0.25, emissive: '#ffb45a', emissiveIntensity: 0 })
  private farol = new THREE.MeshStandardMaterial({ color: '#ffe3ab', emissive: '#ffb14d', emissiveIntensity: 0.3 })
  private hemi = new THREE.HemisphereLight('#dcefff', '#b98f62', 1.5)
  private sol = new THREE.DirectionalLight('#fff0cf', 3)
  private calidas: THREE.PointLight[] = []
  private cielo: THREE.ShaderMaterial
  private motas: THREE.Points
  private motasPos: Float32Array
  private avion = crearAvion()
  private noche = 0
  private paso = 0
  private velPaso = 0.012
  private ojo = new THREE.Vector3(0, 13, 24)
  private mira = new THREE.Vector3(0, 0.5, 0)
  private vuelo = 0

  constructor(ligero: boolean) {
    this.escena.add(this.mundo, this.hemi, this.sol, this.sol.target)
    this.sol.position.set(-6, 10, 6)
    this.sol.castShadow = true
    const s = this.sol.shadow
    s.mapSize.setScalar(ligero ? 1024 : 2048)
    Object.assign(s.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 })
    s.bias = -0.0006
    s.normalBias = 0.03
    s.radius = 4

    this.cielo = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { arriba: { value: new THREE.Color(ESTACIONES.verano.cielo[0]) }, abajo: { value: new THREE.Color(ESTACIONES.verano.cielo[1]) }, noche: { value: 0 } },
      vertexShader: 'varying vec4 vC; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); vC=gl_Position; }',
      fragmentShader: `uniform vec3 arriba,abajo; uniform float noche; varying vec4 vC;
        float h(vec2 p){ return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5); }
        void main(){ float y=vC.y/vC.w*.5+.5; vec3 c=mix(abajo,arriba,smoothstep(.12,1.,y));
          vec2 g=floor(gl_FragCoord.xy/3.); c+=step(.9985,h(g))*noche*smoothstep(.55,.9,y)*.8;
          gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    })
    const boveda = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), this.cielo)
    boveda.frustumCulled = false
    this.escena.add(boveda)

    this.terreno()
    this.camino()
    this.arboles()
    this.gente()
    this.alojamientos()
    this.gustos()
    this.mesa()
    this.nubes()

    const n = ligero ? 140 : 260, r = azar(5)
    this.motasPos = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) this.motasPos.set([(r() - 0.5) * 13, r() * 7, (r() - 0.5) * 13], i * 3)
    const gm = new THREE.BufferGeometry()
    gm.setAttribute('position', new THREE.BufferAttribute(this.motasPos, 3))
    this.motas = new THREE.Points(gm, new THREE.PointsMaterial({ size: 0.085, map: redonda(), color: '#fff', transparent: true, opacity: 0, depthWrite: false }))
    this.escena.add(this.motas)

    this.avion.scale.setScalar(1.5)
    this.avion.visible = false
    this.escena.add(this.avion)
  }

  private pieza(nombre: string, x: number, z: number, y = suelo(x, z)): THREE.Group {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.scale.setScalar(0.0001)
    g.visible = false
    this.mundo.add(g)
    this.piezas.set(nombre, { g, quiere: 0, v: 0, vel: 0, retraso: 0 })
    return g
  }

  private terreno() {
    const capa = (hasta: (a: number) => number, alto: number, falda: boolean) => {
      const R = 30, S = 88, pos: number[] = [], idx: number[] = []
      for (let i = 0; i <= R + (falda ? 1 : 0); i++) for (let j = 0; j <= S; j++) {
        const a = (j / S) * Math.PI * 2, r = (Math.min(i, R) / R) * borde(a) * hasta(a)
        const x = Math.cos(a) * r, z = Math.sin(a) * r
        pos.push(x, i > R ? altura(x, z) - 0.05 : altura(x, z) + alto, z)
      }
      const filas = R + (falda ? 1 : 0), w = S + 1
      for (let i = 0; i < filas; i++) for (let j = 0; j < S; j++) {
        const a = i * w + j
        idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setIndex(idx)
      g.computeVertexNormals()
      return g
    }
    const arena = malla(capa(() => 1.24, 0, false), new THREE.MeshStandardMaterial({ color: '#f0d6a2', roughness: 1 }))
    const verde = malla(capa(hierbaHasta, 0.05, true), this.hierba)
    arena.castShadow = false
    this.mundo.add(arena, verde)

    const agua = new THREE.MeshStandardMaterial({ color: '#3fb0bd', roughness: 0.18, transparent: true, opacity: 0.8 })
    const mar = malla(new THREE.CylinderGeometry(6.3, 6.3, 0.62, 96), agua, 0, -0.35)
    mar.castShadow = false
    const base = malla(new THREE.CylinderGeometry(6.3, 5.7, 0.5, 96), liso('#d9b98a'), 0, -0.9)
    const pie = malla(new THREE.CylinderGeometry(5.7, 5.2, 0.22, 96), liso('#a9764b'), 0, -1.25)
    const fondo = malla(new THREE.CylinderGeometry(6.28, 6.28, 0.04, 96), liso('#2c8b9d'), 0, -0.62)
    this.mundo.add(mar, base, pie, fondo)
    // Espuma: dos orlas que van y vienen siguiendo la costa.
    for (let k = 0; k < 2; k++) {
      const f = new THREE.Shape(), hueco = new THREE.Path()
      for (let j = 0; j <= 96; j++) {
        const a = (j / 96) * Math.PI * 2
        const r1 = borde(a) * 1.045, r2 = r1 - 0.07
        if (j) { f.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); hueco.lineTo(Math.cos(a) * r2, Math.sin(a) * r2) }
        else { f.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); hueco.moveTo(Math.cos(a) * r2, Math.sin(a) * r2) }
      }
      f.holes.push(hueco)
      const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, side: THREE.DoubleSide })
      const e = new THREE.Mesh(new THREE.ShapeGeometry(f), m)
      e.rotation.x = Math.PI / 2
      e.position.y = -0.03
      this.mundo.add(e)
      this.animar.push(t => {
        const u = (t * 0.16 + k * 0.5) % 1
        e.scale.setScalar(1.1 - u * 0.09)
        m.opacity = Math.sin(u * Math.PI) * 0.75
      })
    }
  }

  private camino() {
    const n = 46, r = azar(3), o = new THREE.Object3D()
    const losas = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.18, 0.05, 7), liso('#f3e4c8'), n)
    for (let i = 0; i < n; i++) {
      const p = enCamino(i / n, (r() - 0.5) * 0.1)
      o.position.set(p.x, suelo(p.x, p.z) + 0.015, p.z)
      o.rotation.y = r() * 3
      o.scale.setScalar(0.8 + r() * 0.35)
      o.updateMatrix()
      losas.setMatrixAt(i, o.matrix)
    }
    losas.receiveShadow = true
    this.mundo.add(losas)
    // Paradas: las del ritmo tranquilo están en todos, y se van añadiendo.
    const orden = [0.06, 0.4, 0.72, 0.24, 0.56, 0.88, 0.15, 0.32, 0.64]
    orden.forEach((u, i) => {
      const p = enCamino(u, 0.33), g = this.pieza(`parada${i}`, p.x, p.z)
      g.add(cil(0.018, 0.018, 0.62, liso('#8a5a3a')))
      const f = new THREE.Shape()
      f.moveTo(0, 0); f.lineTo(0.3, 0.1); f.lineTo(0, 0.2)
      const b = malla(new THREE.ExtrudeGeometry(f, { depth: 0.015, bevelEnabled: false }), liso(['#d4582b', '#e9a23b', '#2f8f86'][i % 3]), 0.01, 0.4)
      g.add(b)
      this.animar.push(t => { b.rotation.y = Math.sin(t * 2.4 + i) * 0.3 - 0.4 })
    })
  }

  private arboles() {
    const r = azar(21), sitios: [number, number, number][] = []
    const ocupado: [number, number, number][] = [
      [-2.4, -2.6, 1.55], [2.4, -2.45, 1.25], [-3.5, -0.35, 0.85], [3.45, -0.5, 0.95], [0, -1.75, 1.45], [-2.9, 2.35, 1], [-0.7, 3.2, 0.8], [1.9, 3, 1.1], [3.45, 1.5, 0.8],
    ]
    for (let i = 0; i < 900 && sitios.length < 24; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * borde(a) * (hierbaHasta(a) - 0.06), x = Math.cos(a) * d, z = Math.sin(a) * d
      const e = Math.hypot((x - ELIPSE.x) / (ELIPSE.a + 0.62), (z - ELIPSE.z) / (ELIPSE.b + 0.62))
      if (e < 1 || (z > 1.2 && Math.abs(x) < 2.6) || ocupado.some(o => Math.hypot(x - o[0], z - o[1]) < o[2]) || sitios.some(o => Math.hypot(x - o[0], z - o[1]) < 0.42)) continue
      sitios.push([x, z, 0.62 + r() * 0.5])
    }
    sitios.forEach(([x, z, e], i) => {
      const g = this.arbol(i % 3, i % 4 === 0)
      g.position.set(x, suelo(x, z), z)
      g.scale.setScalar(e)
      this.mundo.add(g)
      this.animar.push(t => { g.rotation.z = Math.sin(t * 1.1 + i) * 0.025 })
    })
  }

  private arbol(color: number, pino: boolean): THREE.Group {
    const g = new THREE.Group(), c = this.copas[color]
    g.add(cil(0.045, 0.065, 0.36, liso('#8a5d3c'), 0, 0, 0, 7))
    if (pino) for (let k = 0; k < 3; k++) g.add(malla(new THREE.ConeGeometry(0.36 - k * 0.085, 0.42, 8), c, 0, 0.5 + k * 0.25))
    else {
      g.add(malla(new THREE.IcosahedronGeometry(0.33, 1), c, 0, 0.62))
      g.add(malla(new THREE.IcosahedronGeometry(0.22, 1), c, 0.2, 0.5, 0.08), malla(new THREE.IcosahedronGeometry(0.2, 1), c, -0.17, 0.55, -0.1))
    }
    return g
  }

  private gente() {
    const colores = ['#d4582b', '#2f7f8f', '#e9a23b', '#7b4f8c', '#3f8a58', '#c9405e', '#4a63ad', '#e58a6a', '#e9a23b', '#d4582b', '#2f7f8f', '#c9405e', '#7b4f8c', '#3f8a58']
    const pieles = ['#f0c6a0', '#d99f74', '#8d5a3b', '#f4d3b5', '#b97a52']
    const pelos = ['#3b2519', '#7a4a26', '#1f1a1a', '#d2a35a', '#9a4a28']
    for (let i = 0; i < 14; i++) {
      const nino = i >= 8, g = new THREE.Group(), c = liso(colores[i])
      const cuerpo = malla(new THREE.CapsuleGeometry(0.115, 0.2, 5, 14), c, 0, 0.25)
      g.add(cuerpo, malla(new THREE.SphereGeometry(0.105, 18, 14), liso(pieles[i % 5]), 0, 0.55))
      const pelo = malla(new THREE.SphereGeometry(0.114, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), liso(pelos[(i * 3) % 5]), 0, 0.565, -0.012)
      pelo.rotation.x = -0.3
      g.add(pelo)
      const mochila = caja(0.15, 0.2, 0.09, liso(nino ? '#f6c453' : '#8a5a3a'), 0, 0.2, -0.14, 0.035)
      g.add(mochila)
      if (i % 3 === 0) {
        g.add(cil(0.17, 0.17, 0.015, liso('#f0d9a8'), 0, 0.605, 0, 20), cil(0.085, 0.1, 0.075, liso('#f0d9a8'), 0, 0.615, 0, 20))
      }
      const piernas = [-1, 1].map(s => {
        const p = new THREE.Group()
        p.position.set(0.05 * s, 0.15, 0)
        p.add(malla(new THREE.CapsuleGeometry(0.034, 0.08, 4, 8), liso('#4b3b35'), 0, -0.07))
        g.add(p)
        return p
      })
      g.visible = false
      this.mundo.add(g)
      this.personas.push({ g, fase: 0, v: 0, quiere: 0 })
      this.animar.push(t => {
        const w = Math.sin(t * (6 + this.velPaso * 90) + i * 1.7)
        piernas[0].rotation.x = w * 0.6
        piernas[1].rotation.x = -w * 0.6
        g.rotation.z = w * 0.035
      })
    }
  }

  private ventanas(g: THREE.Group, xs: number[], ys: number[], z: number, w = 0.15, h = 0.2) {
    for (const x of xs) for (const y of ys) {
      g.add(caja(w + 0.05, h + 0.05, 0.03, liso('#fff8ea'), x, y - 0.025, z, 0.01), caja(w, h, 0.04, this.ventana, x, y, z + 0.005, 0.01))
    }
  }

  private tejado(w: number, h: number, d: number, m: THREE.Material): THREE.Mesh {
    const f = new THREE.Shape()
    f.moveTo(-w / 2, 0); f.lineTo(0, h); f.lineTo(w / 2, 0); f.closePath()
    const g = new THREE.ExtrudeGeometry(f, { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 })
    g.translate(0, 0, -d / 2)
    return malla(g, m)
  }

  private alojamientos() {
    const X = 0, Z = -1.72
    { // Hotel
      const g = this.pieza('hotel', X, Z)
      g.add(caja(1.5, 1.95, 0.9, liso('#f6e3cb')), caja(1.64, 0.1, 1.04, liso('#d4582b'), 0, 1.95), caja(0.6, 0.3, 0.5, liso('#ead0b0'), 0, 2.05))
      this.ventanas(g, [-0.52, -0.175, 0.175, 0.52], [0.68, 1.1, 1.52], 0.45)
      g.add(caja(0.34, 0.42, 0.05, this.ventana, 0, 0, 0.45, 0.02), caja(0.66, 0.05, 0.36, liso('#d4582b'), 0, 0.47, 0.6))
      for (const s of [-1, 1]) g.add(cil(0.022, 0.022, 0.47, liso('#c99b52'), 0.28 * s, 0, 0.74), cil(0.1, 0.075, 0.14, liso('#a65a38'), 0.52 * s, 0, 0.62), malla(new THREE.IcosahedronGeometry(0.14, 1), this.copas[1], 0.52 * s, 0.24, 0.62))
      for (let k = 0; k < 3; k++) g.add(malla(new THREE.OctahedronGeometry(0.075), this.farol, -0.18 + k * 0.18, 2.47))
    }
    { // Apartamentos: casitas de canal, cada una de su color
      const g = this.pieza('apartamento', X, Z)
      const casas: [number, number, string, string][] = [[-0.62, 1.5, '#e9906b', '#7a3f2a'], [0, 1.85, '#f3cf7a', '#8a5a3a'], [0.62, 1.4, '#7fb3b8', '#3f5f6b']]
      for (const [x, h, c, t] of casas) {
        g.add(caja(0.6, h, 0.85, liso(c), x))
        const te = this.tejado(0.66, 0.36, 0.86, liso(t)); te.position.set(x, h, 0); g.add(te)
        this.ventanas(g, [x - 0.14, x + 0.14], h > 1.6 ? [0.6, 1, 1.4] : [0.6, 1], 0.425, 0.13, 0.22)
        g.add(caja(0.17, 0.36, 0.05, liso(t), x, 0, 0.43, 0.02))
      }
      g.add(caja(0.5, 0.05, 0.16, liso('#fff8ea'), 0, 0.88, 0.5))
      for (let k = 0; k < 4; k++) g.add(malla(new THREE.IcosahedronGeometry(0.06, 0), liso(['#e85d75', '#f7b2c0'][k % 2]), -0.17 + k * 0.115, 0.97, 0.52))
    }
    { // Casa con encanto
      const g = this.pieza('rural', X, Z)
      g.add(caja(1.45, 0.82, 1, liso('#efe2cc')), caja(1.5, 0.26, 1.05, liso('#b9a58a')))
      const te = this.tejado(1.32, 0.72, 1.62, liso('#b5502f')); te.rotation.y = Math.PI / 2; te.position.y = 0.8; g.add(te)
      g.add(caja(0.2, 0.62, 0.2, liso('#b9a58a'), 0.42, 1.12, -0.16))
      this.ventanas(g, [-0.46, 0.46], [0.36], 0.5, 0.2, 0.24)
      g.add(caja(0.27, 0.52, 0.05, liso('#3d7a70'), 0, 0, 0.51, 0.02))
      for (let k = 0; k < 7; k++) if (k !== 3) g.add(caja(0.05, 0.22, 0.03, liso('#fff8ea'), -0.75 + k * 0.25, 0, 0.85, 0.01))
      g.add(caja(0.6, 0.03, 0.02, liso('#fff8ea'), -0.5, 0.13, 0.85, 0.005), caja(0.6, 0.03, 0.02, liso('#fff8ea'), 0.5, 0.13, 0.85, 0.005))
      for (let k = 0; k < 4; k++) {
        const h = malla(new THREE.IcosahedronGeometry(0.1, 1), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, roughness: 1 }), 0.42, 1.8, -0.16)
        h.castShadow = false
        g.add(h)
        this.animar.push(t => {
          const u = (t * 0.22 + k / 4) % 1
          h.position.set(0.42 + u * 0.3 + Math.sin(u * 6 + k) * 0.04, 1.78 + u * 0.95, -0.16)
          h.scale.setScalar(0.5 + u * 1.3)
          ;(h.material as THREE.MeshStandardMaterial).opacity = (1 - u) * 0.75
        })
      }
    }
    { // Resort: bungalós, palmeras y piscina
      const g = this.pieza('resort', X, Z)
      for (const x of [-0.78, 0.78]) {
        for (const a of [-0.24, 0.24]) for (const b of [-0.24, 0.24]) g.add(cil(0.03, 0.03, 0.2, liso('#8a5a3a'), x + a, 0, -0.18 + b, 8))
        g.add(caja(0.66, 0.5, 0.62, liso('#f3dfbd'), x, 0.17, -0.18), malla(new THREE.ConeGeometry(0.64, 0.56, 9), liso('#c79a55'), x, 0.94, -0.18))
        g.add(caja(0.2, 0.34, 0.04, this.ventana, x, 0.19, 0.13, 0.01))
      }
      const agua = new THREE.MeshStandardMaterial({ color: '#4fd0dc', roughness: 0.1, emissive: '#1d8f9f', emissiveIntensity: 0.25 })
      g.add(cil(0.5, 0.5, 0.09, liso('#fff6e4'), 0, 0, 0.32, 40), cil(0.42, 0.42, 0.1, agua, 0, 0.005, 0.32, 40))
      const flot = malla(new THREE.TorusGeometry(0.1, 0.04, 10, 24), liso('#f0708a'), 0.1, 0.12, 0.34)
      flot.rotation.x = Math.PI / 2
      g.add(flot)
      this.animar.push(t => flot.position.set(Math.cos(t * 0.5) * 0.22, 0.12, 0.32 + Math.sin(t * 0.5) * 0.2))
      const p = this.palmera(1.25); p.position.set(0, 0, -0.42); g.add(p)
    }
    { // Camping
      const g = this.pieza('camping', X, Z)
      const tienda = (x: number, z: number, e: number, c: string, giro: number) => {
        const t = this.tejado(1, 0.82, 1.05, liso(c)); t.position.set(x, 0, z); t.scale.setScalar(e); t.rotation.y = giro
        const boca = new THREE.Shape(); boca.moveTo(-0.24, 0); boca.lineTo(0, 0.56); boca.lineTo(0.24, 0)
        const b = new THREE.Mesh(new THREE.ShapeGeometry(boca), this.farol); b.position.z = 0.565
        t.add(b); g.add(t)
      }
      tienda(-0.5, -0.1, 1, '#d4582b', 0.3); tienda(0.68, -0.05, 0.82, '#2f8f86', -0.35)
      for (let k = 0; k < 4; k++) { const l = cil(0.035, 0.035, 0.36, liso('#7a4a2c'), 0.08, -0.12, 0.62, 7); l.rotation.set(1.35, (k * Math.PI) / 4, 0, 'YXZ'); g.add(l) }
      const llama = malla(new THREE.ConeGeometry(0.1, 0.32, 7), new THREE.MeshBasicMaterial({ color: '#ff9a3c' }), 0.08, 0.24, 0.62)
      llama.castShadow = false
      g.add(llama)
      this.animar.push(t => llama.scale.set(1 + Math.sin(t * 9) * 0.1, 1 + Math.sin(t * 13) * 0.18, 1))
    }
  }

  private palmera(alto: number): THREE.Group {
    const g = new THREE.Group(), n = 7
    for (let k = 0; k < n; k++) {
      const u = k / n, s = cil(0.05 - u * 0.015, 0.06 - u * 0.015, alto / n + 0.02, liso('#a8774a'), Math.pow(u, 2) * 0.26, u * alto, 0, 8)
      s.rotation.z = -u * 0.34
      g.add(s)
    }
    const f = new THREE.Shape()
    f.moveTo(0, 0); f.quadraticCurveTo(0.3, 0.13, 0.68, 0); f.quadraticCurveTo(0.3, -0.13, 0, 0)
    const geo = new THREE.ShapeGeometry(f, 10), p = geo.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.12 * Math.sin(p.getX(i) * 2.6) - Math.pow(p.getX(i), 2) * 0.72 - Math.abs(p.getY(i)) * 0.5)
    geo.computeVertexNormals()
    for (let k = 0; k < 8; k++) {
      const h = malla(geo, mat('#4d9a50', { side: THREE.DoubleSide }), 0.27, alto, 0)
      h.rotation.set(-Math.PI / 2, 0, (k / 8) * Math.PI * 2)
      g.add(h)
    }
    for (let k = 0; k < 3; k++) g.add(malla(new THREE.SphereGeometry(0.05, 10, 8), liso('#7a4a2c'), 0.27 + Math.cos(k * 2.1) * 0.07, alto - 0.05, Math.sin(k * 2.1) * 0.07))
    return g
  }

  private gustos() {
    { // Playa
      const g = this.pieza('playa', 1.95, 3.05, altura(1.95, 3.05))
      const s = new THREE.Group(); s.rotation.z = 0.2; s.position.set(-0.15, 0, 0)
      s.add(cil(0.02, 0.02, 1, liso('#fff8ea'), 0, 0, 0, 8))
      for (let k = 0; k < 8; k++) s.add(malla(new THREE.ConeGeometry(0.62, 0.26, 3, 1, false, (k / 8) * Math.PI * 2, Math.PI / 4), liso(k % 2 ? '#fff4e2' : '#e2583a', { side: THREE.DoubleSide }), 0, 1))
      g.add(s)
      const toalla = caja(0.32, 0.02, 0.7, liso('#2f8f9d'), 0.28, 0.02, 0.05, 0.008); toalla.rotation.y = 0.3; toalla.rotation.x = 0.09
      g.add(toalla, malla(new THREE.SphereGeometry(0.12, 18, 14), liso('#f6c453'), 0.62, 0.1, -0.28))
      const p = this.palmera(1.35); p.position.set(-0.75, 0, -0.42); p.rotation.y = 2.4; g.add(p)
    }
    { // Montaña
      const g = this.pieza('montana', -2.4, -2.6)
      const pico = (x: number, z: number, r: number, h: number) => {
        const geo = new THREE.ConeGeometry(r, h, 9, 5), p = geo.attributes.position, a = azar(Math.round(h * 100))
        const dx: Record<string, number> = {}
        for (let i = 0; i < p.count; i++) {
          const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 50)).join() // redondeo: la costura del cono comparte vértices
          dx[k] ??= 1 + (a() - 0.5) * 0.34
          if (p.getY(i) < h / 2 - 0.01) { p.setX(i, p.getX(i) * dx[k]); p.setZ(i, p.getZ(i) * dx[k]) }
        }
        geo.computeVertexNormals()
        const c = new Float32Array(p.count * 3), nieve = new THREE.Color('#fbfdff'), roca = new THREE.Color('#8b8078'), pie = new THREE.Color('#7d9a5b')
        for (let i = 0; i < p.count; i++) { const y = p.getY(i) / h + 0.5; (y > 0.58 ? nieve : y > 0.15 ? roca : pie).toArray(c, i * 3) }
        geo.setAttribute('color', new THREE.BufferAttribute(c, 3))
        g.add(malla(geo, mat('#ffffff', { vertexColors: true }), x, h / 2 - 0.08, z))
      }
      pico(0, 0, 1.15, 2.5); pico(0.85, 0.35, 0.72, 1.45); pico(-0.7, 0.45, 0.68, 1.2)
    }
    { // Naturaleza: bosquecillo con estanque y setas
      const g = this.pieza('naturaleza', -2.9, 2.3)
      g.add(cil(0.42, 0.42, 0.04, new THREE.MeshStandardMaterial({ color: '#58b7c0', roughness: 0.1 }), 0.15, 0, 0.12, 24))
      for (const [x, z, e, p] of [[-0.55, -0.3, 1.25, 1], [-0.1, -0.55, 1.5, 0], [0.55, -0.4, 1.1, 1], [-0.6, 0.35, 0.95, 0]] as const) {
        const a = this.arbol(p ? 2 : 0, !!p); a.position.set(x, 0, z); a.scale.setScalar(e); g.add(a)
      }
      for (const [x, z] of [[0.62, 0.1], [0.5, 0.42], [-0.28, 0.5]]) g.add(cil(0.028, 0.035, 0.1, liso('#fff4e2'), x, 0, z, 8), malla(new THREE.SphereGeometry(0.08, 14, 8, 0, 7, 0, 1.5), liso('#d9402b'), x, 0.085, z))
    }
    { // Arte y museos: templo
      const g = this.pieza('cultura', 3.45, -0.5), m = liso('#fbf1df')
      g.rotation.y = -0.45
      for (let k = 0; k < 3; k++) g.add(caja(1.42 - k * 0.13, 0.08, 1.02 - k * 0.13, m, 0, k * 0.08, 0, 0.012))
      for (let k = 0; k < 5; k++) for (const z of [-0.33, 0.33]) g.add(cil(0.05, 0.06, 0.72, m, -0.48 + k * 0.24, 0.24, z, 14))
      g.add(caja(0.8, 0.66, 0.36, liso('#e8d3b0'), 0, 0.24), caja(1.24, 0.09, 0.86, m, 0, 0.96, 0, 0.012))
      const t = this.tejado(1.24, 0.3, 0.8, liso('#d98a5b')); t.position.y = 1.07; g.add(t)
    }
    { // Historia: castillo
      const g = this.pieza('historia', -3.5, -0.35), p = liso('#d8c6ab')
      g.rotation.y = 0.45
      g.add(caja(0.86, 0.6, 0.62, p))
      for (const [x, z, h] of [[-0.45, 0.3, 1.02], [0.45, 0.3, 1.02], [-0.45, -0.3, 1.32], [0.45, -0.3, 1.2]]) {
        g.add(cil(0.17, 0.19, h, p, x, 0, z, 14), cil(0.21, 0.19, 0.09, p, x, h, z, 14), malla(new THREE.ConeGeometry(0.23, 0.4, 14), liso('#b5502f'), x, h + 0.29, z))
      }
      for (let k = 0; k < 4; k++) g.add(caja(0.09, 0.1, 0.09, p, -0.21 + k * 0.14, 0.6, 0.27, 0.01))
      g.add(caja(0.2, 0.34, 0.05, liso('#6b4228'), 0, 0, 0.31, 0.02))
      const b = caja(0.24, 0.13, 0.01, liso('#d4582b'), -0.33, 1.78, -0.3, 0.004)
      g.add(b, cil(0.012, 0.012, 0.3, liso('#6b4228'), -0.45, 1.65, -0.3, 6))
    }
    { // Mercado
      const g = this.pieza('mercados', -0.95, 0.72)
      for (const x of [-0.38, 0.38]) for (const z of [-0.2, 0.24]) g.add(cil(0.022, 0.022, 0.78, liso('#8a5a3a'), x, 0, z, 8))
      g.add(caja(0.84, 0.3, 0.32, liso('#a8693f'), 0, 0, 0.08))
      for (let k = 0; k < 6; k++) { const t = caja(0.15, 0.03, 0.64, liso(k % 2 ? '#fff4e2' : '#2f8f86'), -0.375 + k * 0.15, 0.8, 0.06, 0.01); t.rotation.x = 0.26; g.add(t) }
      const fr = ['#e2583a', '#f2b134', '#7bb04e', '#8d4b8f']
      for (let k = 0; k < 12; k++) g.add(malla(new THREE.SphereGeometry(0.052, 10, 8), liso(fr[Math.floor(k / 3)]), -0.33 + Math.floor(k / 3) * 0.22 + (k % 3 === 2 ? 0.045 : 0), 0.34 + (k % 3 === 2 ? 0.06 : 0), 0.04 + (k % 3) * 0.075))
    }
    { // Noria
      const g = this.pieza('parques', 2.4, -2.45), rueda = new THREE.Group(), R = 0.95
      rueda.position.y = 1.3
      for (const z of [-0.12, 0.12]) { const a = malla(new THREE.TorusGeometry(R, 0.026, 8, 48), liso('#fff4e2'), 0, 0, z); rueda.add(a) }
      const cab: THREE.Group[] = []
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2, radio = malla(new THREE.CylinderGeometry(0.012, 0.012, R * 2, 6), liso('#f2b134'))
        radio.rotation.z = a
        if (k < 5) rueda.add(radio)
        const c = new THREE.Group()
        c.position.set(Math.cos(a) * R, Math.sin(a) * R, 0)
        c.add(caja(0.17, 0.14, 0.17, liso(['#e2583a', '#2f8f86', '#f2b134', '#7b4f8c', '#e58aa0'][k % 5]), 0, -0.21), malla(new THREE.ConeGeometry(0.13, 0.08, 12), liso('#fff4e2'), 0, -0.03))
        rueda.add(c, malla(new THREE.SphereGeometry(0.03, 8, 6), this.farol, Math.cos(a) * R, Math.sin(a) * R, 0.15))
        cab.push(c)
      }
      for (const z of [-0.24, 0.24]) for (const s of [-1, 1]) { const p = malla(new THREE.CylinderGeometry(0.03, 0.035, 1.42, 8), liso('#d4582b'), 0.27 * s, 0.65, z); p.rotation.z = 0.4 * s; g.add(p) }
      const eje = malla(new THREE.CylinderGeometry(0.07, 0.07, 0.54, 16), liso('#d4582b'), 0, 1.3); eje.rotation.x = Math.PI / 2
      g.add(rueda, eje); g.rotation.y = -0.35
      this.animar.push(t => { rueda.rotation.z = t * 0.28; cab.forEach(c => { c.rotation.z = -t * 0.28 }) })
    }
    { // Aventura: globo aerostático
      const g = this.pieza('aventura', -4.1, 1.2, 3), geo = new THREE.SphereGeometry(0.72, 24, 18), p = geo.attributes.position
      const c = new Float32Array(p.count * 3), col = ['#d4582b', '#f6c453', '#fff4e2', '#2f8f86'].map(x => new THREE.Color(x))
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i)
        if (y < 0) { const k = 1 - 0.62 * Math.pow(-y / 0.72, 1.6); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 1.22) }
        col[Math.floor((i % 25) / 2) % 4].toArray(c, i * 3)
      }
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals()
      g.add(malla(geo, liso('#ffffff', { vertexColors: true }), 0, 0.9), caja(0.26, 0.2, 0.26, liso('#a8693f'), 0, -0.42))
      for (const x of [-0.1, 0.1]) for (const z of [-0.1, 0.1]) g.add(cil(0.007, 0.007, 0.36, liso('#6b4228'), x, -0.24, z, 5))
      this.animar.push(t => g.position.set(-4.1 + Math.sin(t * 0.21) * 0.45, 3 + Math.sin(t * 0.5) * 0.18, 1.2 + Math.cos(t * 0.17) * 0.4))
    }
    { // Relax: termas
      const g = this.pieza('relax', -0.7, 3.1), r = azar(9)
      g.add(cil(0.45, 0.45, 0.06, new THREE.MeshStandardMaterial({ color: '#6fd3d0', roughness: 0.12 }), 0, 0, 0, 28))
      for (let k = 0; k < 13; k++) { const a = (k / 13) * Math.PI * 2, s = malla(new THREE.DodecahedronGeometry(0.1 + r() * 0.05, 0), mat('#8c8580'), Math.cos(a) * 0.5, 0.05, Math.sin(a) * 0.5); s.rotation.set(r() * 3, r() * 3, 0); g.add(s) }
      g.add(malla(new THREE.SphereGeometry(0.09, 14, 10), liso('#e8b48c'), -0.12, 0.13, -0.05), malla(new THREE.SphereGeometry(0.098, 14, 8, 0, 7, 0, 1.3), liso('#fff4e2'), -0.12, 0.145, -0.05))
      for (let k = 0; k < 6; k++) {
        const v = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false }))
        g.add(v)
        this.animar.push(t => { const u = (t * 0.25 + k / 6) % 1; v.position.set(Math.sin(k * 2.4) * 0.26 + Math.sin(u * 5 + k) * 0.05, 0.12 + u * 0.85, Math.cos(k * 2.4) * 0.26); v.scale.setScalar(0.5 + u); (v.material as THREE.MeshBasicMaterial).opacity = Math.sin(u * Math.PI) * 0.34 })
      }
    }
    { // Animales: una ballena que asoma
      const g = this.pieza('animales', -5.05, 1.9, -0.05), b = new THREE.Group(), azul = liso('#3f6f94')
      const c = malla(new THREE.SphereGeometry(0.42, 26, 18), azul); c.scale.set(1, 0.72, 1.45)
      const panza = malla(new THREE.SphereGeometry(0.41, 26, 18), liso('#e6eef0'), 0, -0.06, 0.05); panza.scale.set(0.95, 0.68, 1.4)
      const cola = malla(new THREE.ConeGeometry(0.2, 0.72, 14), azul, 0, 0.1, -0.78); cola.rotation.x = -Math.PI / 2 + 0.32
      b.add(c, panza, cola)
      for (const s of [-1, 1]) {
        const a = malla(new THREE.SphereGeometry(0.2, 14, 8), azul, 0.17 * s, 0.24, -1.12); a.scale.set(1.15, 0.18, 0.6); a.rotation.y = 0.5 * s; b.add(a)
        b.add(malla(new THREE.SphereGeometry(0.035, 10, 8), liso('#1c1a1a'), 0.36 * s, 0.05, 0.36))
      }
      g.add(b)
      const gotas = [...Array(6)].map((_, k) => { const d = malla(new THREE.SphereGeometry(0.045, 8, 6), liso('#dff5f8')); d.castShadow = false; d.userData.k = k; g.add(d); return d })
      this.animar.push(t => {
        const u = Math.sin(t * 0.7)
        b.position.y = -0.12 + u * 0.24; b.rotation.x = -u * 0.2; b.rotation.y = 0.9
        gotas.forEach(d => { const k = d.userData.k as number, w = (t * 0.9 + k / 6) % 1; d.visible = u > 0.1; d.position.set(Math.cos(k * 1.05) * w * 0.24, b.position.y + 0.32 + Math.sin(w * Math.PI) * 0.5, 0.12 + Math.sin(k * 1.05) * w * 0.24) })
      })
    }
    { // Barco
      const g = this.pieza('barco', 5.1, 1.6, -0.06), f = new THREE.Shape()
      f.moveTo(-0.5, 0.2); f.lineTo(0.62, 0.2); f.quadraticCurveTo(0.4, -0.08, 0.2, -0.1); f.lineTo(-0.36, -0.1); f.closePath()
      const casco = malla(new THREE.ExtrudeGeometry(f, { depth: 0.26, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 3 }), liso('#c8552b'), 0, 0.06, -0.13)
      const vela = (pts: [number, number][]) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return malla(new THREE.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: false }), liso('#fffaf0')) }
      g.add(casco, cil(0.022, 0.022, 1.35, liso('#8a5a3a'), 0.05, 0.2, 0, 8), vela([[0, 0.4], [0, 1.5], [-0.5, 0.42]]), vela([[0.11, 0.42], [0.11, 1.3], [0.56, 0.42]]))
      this.animar.push(t => { const a = 0.4 + Math.sin(t * 0.13) * 0.1; g.position.set(Math.cos(a) * 5.5, -0.07 + Math.sin(t * 1.3) * 0.025, Math.sin(a) * 5.5); g.rotation.set(Math.sin(t) * 0.05, -a - Math.PI / 2, Math.sin(t * 1.3) * 0.04) })
    }
    { // Vida nocturna: escenario con focos
      const g = this.pieza('noche', 3.4, 1.45)
      g.rotation.y = -0.75
      g.add(caja(1.05, 0.16, 0.7, liso('#5b3a63')), caja(1.05, 0.92, 0.06, liso('#3a2747'), 0, 0.1, -0.32))
      const s = new THREE.Shape()
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + Math.PI / 2, r = k % 2 ? 0.11 : 0.25; if (k) s.lineTo(Math.cos(a) * r, Math.sin(a) * r); else s.moveTo(Math.cos(a) * r, Math.sin(a) * r) }
      const e = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color: '#ffd06b' })); e.position.set(0, 0.64, -0.28); g.add(e)
      for (const [x, c] of [[-0.42, '#ff5d8f'], [0.42, '#4fd0dc']] as const) {
        const foco = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.7, 20, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }))
        foco.geometry.rotateX(Math.PI); foco.geometry.translate(0, 0.85, 0); foco.position.set(x, 0.2, 0.05)
        g.add(foco, caja(0.17, 0.3, 0.17, liso('#241a2c'), x, 0.16, 0.12))
        this.animar.push(t => { foco.rotation.z = Math.sin(t * 1.2 + x * 4) * 0.42 })
      }
    }
  }

  private mesa() {
    const g = this.pieza('mesa', 0.85, 0.78)
    g.add(cil(0.95, 0.98, 0.05, liso('#b98455'), 0, 0, 0, 40), cil(0.4, 0.4, 0.035, liso('#fff8ea'), 0, 0.38, 0, 32), cil(0.045, 0.06, 0.36, liso('#6b4228'), 0, 0.04))
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.5, x = Math.cos(a), z = Math.sin(a)
      g.add(cil(0.115, 0.1, 0.04, liso('#d4582b'), x * 0.6, 0.24, z * 0.6), cil(0.02, 0.03, 0.2, liso('#6b4228'), x * 0.6, 0.05, z * 0.6, 8))
      g.add(cil(0.085, 0.06, 0.018, liso('#dbeaea'), x * 0.26, 0.415, z * 0.26, 20), malla(new THREE.SphereGeometry(0.042, 10, 8), liso(['#e2583a', '#7bb04e', '#f2b134', '#c9405e'][k]), x * 0.26, 0.45, z * 0.26))
    }
    g.add(cil(0.022, 0.028, 0.12, this.farol, 0, 0.415, 0, 10))
    // Guirnaldas entre tres postes
    const postes = [[-0.85, -0.45], [0.85, -0.45], [0, 0.95]].map(([x, z]) => { g.add(cil(0.022, 0.026, 1.3, liso('#6b4228'), x, 0, z, 8)); return new THREE.Vector3(x, 1.28, z) })
    postes.forEach((a, i) => {
      const b = postes[(i + 1) % 3], c = new THREE.QuadraticBezierCurve3(a, a.clone().add(b).multiplyScalar(0.5).setY(0.98), b)
      g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.006, 5), liso('#3b2a22')))
      for (let k = 1; k < 7; k++) { const p = c.getPoint(k / 7), f = malla(new THREE.SphereGeometry(0.042, 12, 10), this.farol, p.x, p.y - 0.05, p.z); f.castShadow = false; g.add(f) }
    })
    for (const [x, y, z, i] of [[0.85, 1.75, 0.8, 4.5], [0, 2.1, -0.4, 2.5]]) {
      const l = new THREE.PointLight('#ffab57', 0, 7, 1.6); l.position.set(x, y, z); l.userData.max = i
      this.calidas.push(l); this.mundo.add(l)
    }
  }

  private nubes() {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.18 }), r = azar(12)
    for (let k = 0; k < 6; k++) {
      const g = new THREE.Group()
      for (let j = 0; j < 5; j++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 + r() * 0.28, 3), m); s.position.set((j - 2) * 0.4, r() * 0.2, (r() - 0.5) * 0.35); s.scale.y = 0.72; g.add(s) }
      const y = k < 2 ? 3.7 + k * 0.7 : -2.1 - r() * 1.4, z = k < 2 ? -4.2 : -1 + r() * 5, x0 = r() * 22
      g.scale.setScalar(k < 2 ? 0.75 : 1.3)
      this.escena.add(g)
      this.animar.push(t => g.position.set(((x0 + t * (0.1 + k * 0.015) + k * 3.6) % 22) - 11, y, z))
    }
  }

  poner(e: EstadoEscena) {
    this.estado = e
    const si = new Set<string>(e.intereses)
    if (e.alojamiento) si.add(e.alojamiento)
    if (e.encuadre === 'mesa' || e.noche) si.add('mesa')
    const paradas = [0, 3, 6, 9][e.ritmo]
    for (let i = 0; i < paradas; i++) si.add(`parada${i}`)
    let n = 0
    this.piezas.forEach((p, nombre) => {
      const q = si.has(nombre) ? 1 : 0
      if (q && !p.quiere) p.retraso = 0.07 * n++
      p.quiere = q
    })
    const visibles = this.personas.filter((_, i) => i < 8 ? i < e.adultos : i - 8 < e.menores)
    this.personas.forEach(p => { p.quiere = visibles.includes(p) ? 1 : 0 })
    // Niños y adultos mezclados, en fila y sin pisarse.
    const hueco = Math.min(0.062, 0.9 / Math.max(1, visibles.length))
    visibles.forEach((p, i) => { p.fase = 0.31 - i * hueco })
    if (!e.despegue) this.vuelo = 0
  }

  colocarCamaraLejos() { this.ojo.set(0, 15, 21) }

  avanzar(dt: number, t: number, quieto: boolean) {
    const e = this.estado
    if (!e) return
    const k = quieto ? 1e6 : 1
    this.animar.forEach(f => f(quieto ? 2 : t, dt))

    this.piezas.forEach(p => {
      if (quieto) { p.v = p.quiere; p.vel = 0 } else if (p.retraso > 0) p.retraso -= dt
      else {
        // Muelle: al aparecer se pasa un poco y vuelve.
        p.vel += ((p.quiere - p.v) * 150 - p.vel * 15) * dt
        p.v = Math.max(0, p.v + p.vel * dt)
        if (!p.quiere && p.v < 0.01) { p.v = 0; p.vel = 0 }
      }
      p.g.visible = p.v > 0.005
      p.g.scale.setScalar(Math.max(0.0001, p.v))
    })

    this.velPaso = amort(this.velPaso, [0.012, 0.008, 0.016, 0.034][e.ritmo], 2 * k, dt)
    if (!quieto) this.paso += this.velPaso * dt
    this.personas.forEach((p, i) => {
      p.v = amort(p.v, p.quiere, 7 * k, dt)
      p.g.visible = p.v > 0.01
      if (!p.g.visible) return
      const u = p.fase + this.paso, a = enCamino(u), b = enCamino(u + 0.01)
      p.g.position.set(a.x, suelo(a.x, a.z) + 0.03 + (quieto ? 0 : Math.abs(Math.sin(t * (6 + this.velPaso * 90) + i * 1.7)) * 0.03), a.z)
      p.g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
      p.g.scale.setScalar(p.v * (i >= 8 ? 0.78 : 1.12))
    })

    // Estación y hora del día
    const E = ESTACIONES[e.estacion], c = new THREE.Color(), f = 1 - Math.exp(-2.4 * k * dt)
    this.noche = amort(this.noche, e.noche ? 1 : 0, 2 * k, dt)
    this.hierba.color.lerp(c.set(E.hierba), f)
    this.copas.forEach((m, i) => m.color.lerp(c.set(E.copas[i]), f))
    const cielo = e.noche ? NOCHE_CIELO : E.cielo
    ;(this.cielo.uniforms.arriba.value as THREE.Color).lerp(c.set(cielo[0]), f)
    ;(this.cielo.uniforms.abajo.value as THREE.Color).lerp(c.set(cielo[1]), f)
    this.cielo.uniforms.noche.value = this.noche
    this.sol.color.lerp(c.set(e.noche ? '#ffb795' : E.sol), f)
    this.sol.intensity = 3 - this.noche * 1.75
    this.sol.position.set(-6 - this.noche * 3, 10 - this.noche * 5.5, 6)
    this.hemi.color.lerp(c.set(e.noche ? '#7d86d6' : '#dcefff'), f)
    this.hemi.intensity = 1.5 - this.noche * 0.1
    this.ventana.emissiveIntensity = this.noche * 1.05
    this.farol.emissiveIntensity = 0.3 + this.noche * 2.2
    this.calidas.forEach(l => { l.intensity = this.noche * (l.userData.max as number) })

    // Nieve, pétalos u hojas. En verano, nada: solo unas pocas motas de sol.
    const pm = this.motas.material as THREE.PointsMaterial
    pm.color.lerp(c.set(E.mota), f)
    pm.opacity = amort(pm.opacity, e.estacion === 'verano' ? 0 : 0.95, 2 * k, dt)
    if (!quieto && pm.opacity > 0.01) {
      const v = e.estacion === 'invierno' ? 0.75 : 0.45, P = this.motasPos
      for (let i = 0; i < P.length; i += 3) {
        P[i] += Math.sin(t * 0.9 + i) * 0.28 * dt
        P[i + 1] -= v * dt * (0.7 + (i % 7) / 10)
        P[i + 2] += Math.cos(t * 0.7 + i) * 0.2 * dt
        if (P[i + 1] < 0) P[i + 1] = 7
      }
      this.motas.geometry.attributes.position.needsUpdate = true
    }

    // Despegue: cruza la isla y se pierde hacia arriba.
    this.avion.visible = e.despegue
    if (e.despegue) {
      this.vuelo = quieto ? 0.45 : Math.min(1, this.vuelo + dt / 5.5)
      const pos = (u: number) => new THREE.Vector3(-9 + 19 * u, 1.9 + 7.5 * u * u, 4.2 - 6.5 * u)
      const p = pos(this.vuelo)
      this.avion.position.copy(p)
      this.avion.lookAt(pos(this.vuelo + 0.02))
      this.avion.rotateZ(-0.16)
    }

    const enc = ENCUADRES[e.encuadre], lejos = Math.max(1, 1.12 / this.aspecto)
    const ob = new THREE.Vector3(...enc.ojo), mi = new THREE.Vector3(...enc.mira)
    ob.sub(mi).multiplyScalar(lejos).applyAxisAngle(new THREE.Vector3(0, 1, 0), (quieto ? 0 : Math.sin(t * 0.13) * 0.13) + this.arrastre.x * -1)
    ob.add(mi)
    this.ojo.lerp(ob, 1 - Math.exp(-1.7 * k * dt))
    this.mira.lerp(mi, 1 - Math.exp(-2.2 * k * dt))
    this.camara.position.copy(this.ojo)
    this.camara.lookAt(this.mira)
  }

  destruir() { (this.motas.material as THREE.PointsMaterial).map?.dispose(); soltar(this.escena); this.sol.shadow.dispose() }
}
