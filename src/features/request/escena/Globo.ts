import * as THREE from 'three'
import texDia from '@/assets/globo/tierra-dia.webp'
import texDia2k from '@/assets/globo/tierra-dia-2k.webp'
import texNoche from '@/assets/globo/tierra-noche.webp'
import texAgua from '@/assets/globo/tierra-agua.webp'
import texRelieve from '@/assets/globo/tierra-relieve.webp'
import { amort, azar, crearAvion, mat, malla, soltar, suave } from './util'
import type { EstadoEscena, Punto } from './tipos'

// La Tierra: imágenes de la NASA (Blue Marble y Black Marble, dominio público)
// y todo lo demás —nubes, atmósfera, estrellas— calculado.

const SOL = new THREE.Vector3(-0.62, 0.42, 0.72).normalize()
const SORPRESAS: [number, number][] = [
  [35, 136], [64.5, -19], [-8.4, 115], [40.7, -74], [31.6, -8], [-13.2, -72.5], [41.9, 12.5], [9.7, -84],
  [-33.9, 18.4], [-41.5, 172], [27.7, 85.3], [36.4, 25.4], [20.6, -87], [13.7, 100.5], [61, 7], [-2.5, 35], [-50, -72], [21, -157],
]

export function aVector({ lat, lng }: Punto, r = 1): THREE.Vector3 {
  const f = THREE.MathUtils.degToRad(90 - lat), t = THREE.MathUtils.degToRad(lng + 180)
  return new THREE.Vector3(-r * Math.sin(f) * Math.cos(t), r * Math.cos(f), r * Math.sin(f) * Math.sin(t))
}

// Se empieza mirando a Europa y África, y desde ahí gira.
const GIRO_INICIAL = (() => { const v = aVector({ lat: 0, lng: -8 }); return -Math.atan2(v.x, v.z) })()

const RUIDO = /* glsl */`
float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n3(p); p=p*2.03+7.1; a*=.5; } return s; }`

export class Globo {
  escena = new THREE.Scene()
  camara = new THREE.PerspectiveCamera(32, 1, 0.05, 60)
  private bola = new THREE.Group()
  private nubes: THREE.Mesh
  private texNubes: THREE.WebGLRenderTarget
  private uTierra: Record<string, THREE.IUniform>
  private texturas: THREE.Texture[] = []
  private pin = new THREE.Group()
  private pinOrigen: THREE.Mesh
  private onda: THREE.Mesh
  private arco: THREE.Mesh | null = null
  private curva: THREE.CatmullRomCurve3 | null = null
  private avion = crearAvion()
  private destellos: THREE.Mesh[] = []
  private giro = GIRO_INICIAL
  private cabeceo = 0.35
  private giroObj = GIRO_INICIAL
  private cabeceoObj = 0.35
  private dist = 4.6
  private distObj = 4.6
  private fijo = false
  private caida = 0
  private avance = 0
  private sorpresa = 0
  private estado: EstadoEscena | null = null
  /** Lo que ha arrastrado el dedo; vuelve solo a su sitio cuando hay destino. */
  arrastre = { x: 0, y: 0 }

  constructor(renderer: THREE.WebGLRenderer, ligero: boolean, alCargar: () => void) {
    const gestor = new THREE.LoadingManager(alCargar)
    const cargador = new THREE.TextureLoader(gestor)
    const cargar = (url: string, color = false) => {
      const t = cargador.load(url)
      t.wrapS = THREE.RepeatWrapping
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
      if (color) t.colorSpace = THREE.SRGBColorSpace
      this.texturas.push(t)
      return t
    }
    this.texNubes = this.hornearNubes(renderer, ligero ? 1024 : 2048)
    this.uTierra = {
      dia: { value: cargar(ligero ? texDia2k : texDia, true) }, noche: { value: cargar(texNoche, true) },
      agua: { value: cargar(texAgua) }, relieve: { value: cargar(texRelieve) }, nubes: { value: this.texNubes.texture },
      sol: { value: SOL }, eje: { value: new THREE.Vector3(0, 1, 0) }, giroNubes: { value: 0 },
    }
    const vert = /* glsl */`varying vec2 vUv; varying vec3 vN; varying vec3 vP;
      void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`
    const seg = ligero ? 64 : 128
    this.bola.add(new THREE.Mesh(new THREE.SphereGeometry(1, seg, seg / 2), new THREE.ShaderMaterial({
      uniforms: this.uTierra, vertexShader: vert,
      fragmentShader: /* glsl */`uniform sampler2D dia,noche,agua,relieve,nubes; uniform vec3 sol,eje; uniform float giroNubes;
        varying vec2 vUv; varying vec3 vN; varying vec3 vP;
        void main(){
          vec3 N0=normalize(vN), V=normalize(cameraPosition-vP);
          vec2 e=vec2(1./2048.,1./1024.);
          float mar=smoothstep(.35,.65,texture2D(agua,vUv).r);
          float hx=texture2D(relieve,vUv+vec2(e.x,0.)).r-texture2D(relieve,vUv-vec2(e.x,0.)).r;
          float hy=texture2D(relieve,vUv+vec2(0.,e.y)).r-texture2D(relieve,vUv-vec2(0.,e.y)).r;
          vec3 E=normalize(cross(eje,N0)), No=cross(N0,E);
          vec3 N=normalize(N0-(E*hx+No*hy)*3.2*(1.-mar));
          float d=dot(N,sol), d0=dot(N0,sol);
          float luz=smoothstep(-.08,.28,d0);
          vec3 c=texture2D(dia,vUv).rgb;
          float g=dot(c,vec3(.3,.59,.11));
          c=mix(vec3(g),c,1.18)*1.75+vec3(.004,.012,.022);
          c=mix(c,c*vec3(.75,1.05,1.12)+vec3(0.,.012,.03),mar);
          float sombra=texture2D(nubes,vUv+vec2(giroNubes+.004,.003)).r;
          vec3 col=c*(.05+1.15*max(d,0.))*(1.-.45*sombra);
          col*=mix(vec3(1.25,.72,.45),vec3(1.),smoothstep(0.,.4,d0));
          vec3 H=normalize(sol+V);
          col+=mar*pow(max(dot(N0,H),0.),26.)*.07*vec3(1.,.9,.75)*(1.-sombra);
          vec3 n=texture2D(noche,vUv).rgb;
          float l=max(0.,n.r-n.b*.8);
          col+=vec3(1.,.66,.3)*l*14.*(1.-luz)*(1.-.7*sombra);
          float borde=pow(1.-max(dot(N0,V),0.),3.2);
          col+=vec3(.28,.58,1.)*borde*(.12+.95*smoothstep(-.25,.5,d0));
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`,
    })))
    this.nubes = new THREE.Mesh(new THREE.SphereGeometry(1.012, seg, seg / 2), new THREE.ShaderMaterial({
      uniforms: { nubes: { value: this.texNubes.texture }, sol: { value: SOL }, giroNubes: this.uTierra.giroNubes },
      vertexShader: vert, transparent: true, depthWrite: false,
      fragmentShader: /* glsl */`uniform sampler2D nubes; uniform vec3 sol; uniform float giroNubes; varying vec2 vUv; varying vec3 vN; varying vec3 vP;
        void main(){ float a=texture2D(nubes,vUv+vec2(giroNubes,0.)).r; vec3 N=normalize(vN); float d=dot(N,sol);
          vec3 c=mix(vec3(1.,.62,.42),vec3(1.),smoothstep(0.,.35,d))*(.04+1.05*smoothstep(-.12,.7,d));
          gl_FragColor=vec4(c,a*.88*smoothstep(-.3,.1,d));
          #include <colorspace_fragment>
        }`,
    }))
    this.bola.add(this.nubes)
    this.escena.add(this.bola)

    const aire = new THREE.Mesh(new THREE.SphereGeometry(1.22, 64, 32), new THREE.ShaderMaterial({
      uniforms: { sol: { value: SOL } }, vertexShader: vert, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      fragmentShader: /* glsl */`uniform vec3 sol; varying vec3 vN; varying vec3 vP;
        void main(){ vec3 V=normalize(vP-cameraPosition); float t=-dot(cameraPosition,V); float r=length(cameraPosition+V*t);
          float a=pow(clamp((1.22-r)/.22,0.,1.),3.4); vec3 c=normalize(cameraPosition+V*t); float d=smoothstep(-.55,.75,dot(c,sol));
          gl_FragColor=vec4(mix(vec3(.95,.45,.25),vec3(.3,.6,1.),smoothstep(.1,.6,d))*a*d*1.05,1.);
          #include <colorspace_fragment>
        }`,
    }))
    this.escena.add(aire)
    this.escena.add(this.estrellas(ligero ? 900 : 2200))
    this.escena.add(new THREE.HemisphereLight('#dfe9ff', '#4a3a55', 1.6))
    const luz = new THREE.DirectionalLight('#fff1dc', 2.6)
    luz.position.copy(SOL)
    this.escena.add(luz)

    // Chincheta
    const rojo = mat('#e0602f', { flatShading: false, roughness: 0.35, emissive: '#c8431b', emissiveIntensity: 0.45 })
    const punta = malla(new THREE.ConeGeometry(0.021, 0.075, 20), rojo, 0, 0.0375)
    punta.rotation.x = Math.PI
    this.pin.add(punta, malla(new THREE.SphereGeometry(0.03, 24, 16), rojo, 0, 0.088),
      malla(new THREE.SphereGeometry(0.0125, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff6ea' }), 0, 0.094, 0.021))
    this.onda = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffb48a', transparent: true, depthWrite: false, side: THREE.DoubleSide }))
    this.onda.rotation.x = -Math.PI / 2
    this.onda.position.y = 0.004
    this.pin.add(this.onda)
    this.pin.visible = false
    this.bola.add(this.pin)
    this.pinOrigen = new THREE.Mesh(new THREE.SphereGeometry(0.014, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffe9c9' }))
    this.pinOrigen.visible = false
    this.bola.add(this.pinOrigen)
    this.avion.scale.setScalar(0.12)
    this.avion.visible = false
    this.bola.add(this.avion)

    const geoD = new THREE.SphereGeometry(0.013, 12, 8)
    for (const [lat, lng] of SORPRESAS) {
      const d = new THREE.Mesh(geoD, new THREE.MeshBasicMaterial({ color: '#ffc07a', transparent: true }))
      d.position.copy(aVector({ lat, lng }, 1.012))
      this.destellos.push(d)
      this.bola.add(d)
    }
  }

  private hornearNubes(renderer: THREE.WebGLRenderer, ancho: number): THREE.WebGLRenderTarget {
    const rt = new THREE.WebGLRenderTarget(ancho, ancho / 2, { wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false })
    const m = new THREE.ShaderMaterial({
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 vUv; ${RUIDO}
        void main(){ float f=(1.-vUv.y)*3.14159265, t=vUv.x*6.2831853; vec3 p=vec3(-sin(f)*cos(t),cos(f),sin(f)*sin(t));
          vec3 q=p*2.1; q.y*=1.7; vec3 w=vec3(fbm(q+3.1),fbm(q+9.7),fbm(q+17.3));
          float v=fbm(q*1.5+w*2.6); float zona=.5+.5*cos(p.y*9.); float u=mix(.6,.5,zona);
          gl_FragColor=vec4(vec3(smoothstep(u,u+.22,v)),1.); }`,
    })
    const cuadro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)
    cuadro.frustumCulled = false
    const s = new THREE.Scene()
    s.add(cuadro)
    renderer.setRenderTarget(rt)
    renderer.render(s, new THREE.Camera())
    renderer.setRenderTarget(null)
    m.dispose()
    cuadro.geometry.dispose()
    return rt
  }

  private estrellas(n: number): THREE.Points {
    const r = azar(7), pos = new Float32Array(n * 3), tam = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - u * u)
      pos.set([s * Math.cos(t) * 30, u * 30, s * Math.sin(t) * 30], i * 3)
      tam[i] = 0.6 + Math.pow(r(), 6) * 3.2
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('tam', new THREE.BufferAttribute(tam, 1))
    return new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'attribute float tam; varying float v; void main(){ v=tam; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=tam*2.; }',
      fragmentShader: 'varying float v; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,.95,.88,smoothstep(.5,.1,d)*min(1.,.3+v*.25)); }',
    }))
  }

  poner(e: EstadoEscena) {
    const antes = this.estado
    this.estado = e
    const mismo = (a: Punto | null | undefined, b: Punto | null) => a?.lat === b?.lat && a?.lng === b?.lng
    const cambiaDestino = !antes || !mismo(antes.destino, e.destino)
    const cambiaOrigen = !antes || !mismo(antes.origen, e.origen)
    if (cambiaDestino && e.destino) {
      const v = aVector(e.destino)
      this.pin.position.copy(v)
      this.pin.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())
      this.caida = 0
    }
    if (cambiaDestino || cambiaOrigen) this.trazar(e.origen, e.destino)
    this.pin.visible = !!e.destino
    this.pinOrigen.visible = !!e.origen
    if (e.origen) this.pinOrigen.position.copy(aVector(e.origen, 1.004))

    let mira: THREE.Vector3 | null = null
    let dist = e.sorpresa ? 4.3 : 4.6
    if (e.destino && e.origen) {
      const a = aVector(e.origen), b = aVector(e.destino)
      const ang = a.angleTo(b)
      mira = a.add(b).normalize()
      dist = 2.7 + 1.7 * suave(0.2, 1.7, ang)
    } else if (e.destino || e.origen) {
      mira = aVector((e.destino ?? e.origen)!)
      dist = 3.35
    }
    this.fijo = !!mira
    this.distObj = dist * (e.lejos ?? 1)
    if (mira && (cambiaDestino || cambiaOrigen)) {
      // El sitio queda algo por encima del centro: así la chincheta se ve de pie.
      const az = Math.atan2(mira.x, mira.z), lat = Math.asin(mira.y)
      const v = Math.PI * 2
      this.giroObj = -az + Math.round((this.giro + az) / v) * v
      this.cabeceoObj = THREE.MathUtils.clamp(lat, -1.1, 1.1) - (e.destino && e.origen ? 0.1 : 0.42)
      this.arrastre.x = this.arrastre.y = 0
    } else if (!mira) this.cabeceoObj = 0.3
  }

  private trazar(o: Punto | null, d: Punto | null) {
    if (this.arco) { this.bola.remove(this.arco); soltar(this.arco); this.arco = null }
    this.curva = null
    this.avance = 0
    this.avion.visible = false
    if (!o || !d) return
    const a = aVector(o), b = aVector(d), ang = a.angleTo(b)
    if (ang < 0.01) return
    const pts: THREE.Vector3[] = []
    const eje = new THREE.Vector3().crossVectors(a, b).normalize()
    for (let i = 0; i <= 48; i++) {
      const t = i / 48
      pts.push(a.clone().applyAxisAngle(eje, ang * t).multiplyScalar(1.006 + Math.sin(Math.PI * t) * Math.min(0.34, ang * 0.2)))
    }
    this.curva = new THREE.CatmullRomCurve3(pts)
    this.arco = new THREE.Mesh(new THREE.TubeGeometry(this.curva, 160, 0.0042, 8), new THREE.ShaderMaterial({
      uniforms: { avance: { value: 0 }, rayas: { value: Math.max(14, Math.round(ang * 26)) } }, transparent: true,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform float avance,rayas; varying vec2 vUv;
        void main(){ if(vUv.x>avance||fract(vUv.x*rayas)>.62) discard; gl_FragColor=vec4(mix(vec3(1.,.86,.66),vec3(1.,.42,.18),vUv.x),1.);
          #include <colorspace_fragment>
        }`,
    }))
    this.bola.add(this.arco)
    this.avion.visible = true
  }

  /** `cerca`: 0 normal … 1 metidos entre las nubes (paso a la isla). */
  avanzar(dt: number, t: number, cerca: number, quieto: boolean) {
    const e = this.estado
    if (!e) return
    const k = quieto ? 1e6 : 1
    if (!this.fijo && !quieto) this.giroObj += dt * (e.sorpresa ? 0.32 : 0.06)
    this.giro = amort(this.giro, this.giroObj, 2.1 * k, dt)
    this.cabeceo = amort(this.cabeceo, this.cabeceoObj, 2.1 * k, dt)
    this.dist = amort(this.dist, this.distObj, 1.7 * k, dt)
    this.bola.rotation.set(THREE.MathUtils.clamp(this.cabeceo + this.arrastre.y, -1.4, 1.4), this.giro + this.arrastre.x, 0)
    const encaje = Math.max(1, 1.08 / this.aspecto)
    this.camara.position.z = THREE.MathUtils.lerp(this.dist * encaje, 1.22, suave(0, 1, cerca))
    this.bola.updateMatrixWorld()
    ;(this.uTierra.eje.value as THREE.Vector3).set(0, 1, 0).applyQuaternion(this.bola.quaternion)
    if (!quieto) this.uTierra.giroNubes.value = (t * 0.0011) % 1

    this.caida = quieto ? 1 : Math.min(1, this.caida + dt / 1.5)
    if (this.pin.visible && e.destino) {
      const u = suave(0.45, 0.85, this.caida)
      const bote = Math.sin(Math.min(1, Math.max(0, (this.caida - 0.85) / 0.15)) * Math.PI) * 0.03
      this.pin.position.copy(aVector(e.destino, 1 + (1 - u) * 0.7 + bote))
      const esc = this.dist / 4 * Math.min(1, u * 3 + 0.001)
      this.pin.scale.setScalar(esc)
      const p = quieto ? 0.45 : (t * 0.55) % 1
      this.onda.scale.setScalar(0.02 + p * 0.08)
      ;(this.onda.material as THREE.MeshBasicMaterial).opacity = u >= 1 ? (1 - p) * 0.9 : 0
    }
    if (this.arco && this.curva) {
      this.avance = quieto ? 1 : Math.min(1, this.avance + dt / 2.6)
      const a = suave(0, 1, this.avance)
      ;(this.arco.material as THREE.ShaderMaterial).uniforms.avance.value = a
      // Al llegar, sigue haciendo la ruta una y otra vez, despacio.
      const u = this.avance < 1 ? a : quieto ? 0.55 : (t * 0.09) % 1
      const p = this.curva.getPoint(u), q = this.curva.getPoint(Math.min(1, u + 0.01)), s = this.curva.getPoint(Math.max(0, u - 0.01))
      this.avion.position.copy(p)
      const z = q.sub(s).normalize(), arriba = p.clone().normalize(), x = new THREE.Vector3().crossVectors(arriba, z).normalize()
      this.avion.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z))
      this.avion.scale.setScalar(0.13 * this.dist / 3 * Math.min(1, Math.sin(Math.PI * Math.min(1, Math.max(0, u))) * 6 + 0.05))
    }
    this.sorpresa = amort(this.sorpresa, e.sorpresa ? 1 : 0, 4 * k, dt)
    this.destellos.forEach((d, i) => {
      const b = 0.55 + 0.45 * Math.sin((quieto ? 1 : t) * 2.4 + i * 1.9)
      d.visible = this.sorpresa > 0.01
      d.scale.setScalar(this.sorpresa * (0.7 + b * 1.1) + 0.001)
      ;(d.material as THREE.MeshBasicMaterial).opacity = this.sorpresa * (0.35 + 0.65 * b)
    })
  }

  aspecto = 1

  /** Dónde cae el pin en pantalla (−1…1), o null si está por detrás. */
  proyectarPin(): THREE.Vector3 | null {
    if (!this.pin.visible || this.caida < 0.85) return null
    const w = this.pin.getWorldPosition(new THREE.Vector3())
    if (w.clone().normalize().dot(this.camara.position.clone().sub(w).normalize()) < 0.08) return null
    return w.multiplyScalar(1.0).project(this.camara)
  }

  destruir() {
    soltar(this.escena)
    this.texturas.forEach(t => t.dispose())
    this.texNubes.dispose()
  }
}
