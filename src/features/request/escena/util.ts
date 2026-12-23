import * as THREE from 'three'

/** Acerca `a` a `b` igual de rápido a 30 que a 120 fotogramas por segundo. */
export const amort = (a: number, b: number, ritmo: number, dt: number) => b + (a - b) * Math.exp(-ritmo * dt)
export const suave = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Azar con semilla: la isla es siempre la misma isla. */
export function azar(semilla: number) {
  let s = semilla
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const materiales = new Map<string, THREE.MeshStandardMaterial>()
/** Material mate de un color, compartido. */
export function mat(color: string, extra?: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const clave = color + (extra ? JSON.stringify(extra) : '')
  let m = materiales.get(clave)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true, ...extra })
    materiales.set(clave, m)
  }
  return m
}
export function soltarMateriales() {
  materiales.forEach(m => m.dispose())
  materiales.clear()
}

export function malla(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m)
  o.position.set(x, y, z)
  o.castShadow = true
  o.receiveShadow = true
  return o
}

export function soltar(raiz: THREE.Object3D) {
  raiz.traverse(o => {
    const m = o as THREE.Mesh
    m.geometry?.dispose()
    const mm = m.material
    if (Array.isArray(mm)) mm.forEach(x => x.dispose())
    else mm?.dispose()
  })
}

/** Avioncito. Mira hacia +Z y mide más o menos 1 de largo. */
export function crearAvion(): THREE.Group {
  const g = new THREE.Group()
  const blanco = mat('#fbf6ee', { flatShading: false, roughness: 0.45 })
  const terracota = mat('#c8552b', { flatShading: false, roughness: 0.5 })
  const cuerpo = malla(new THREE.CapsuleGeometry(0.085, 0.62, 6, 16), blanco)
  cuerpo.rotation.x = Math.PI / 2
  g.add(cuerpo)
  const forma = new THREE.Shape()
  forma.moveTo(0, 0.12); forma.lineTo(0.52, -0.12); forma.lineTo(0.52, -0.2); forma.lineTo(0, -0.1)
  forma.lineTo(-0.52, -0.2); forma.lineTo(-0.52, -0.12); forma.closePath()
  const ala = new THREE.ExtrudeGeometry(forma, { depth: 0.018, bevelEnabled: false })
  const alas = malla(ala, blanco, 0, -0.01, 0.03)
  alas.rotation.x = Math.PI / 2
  g.add(alas)
  const cola = malla(ala, terracota, 0, 0.03, -0.33)
  cola.rotation.x = Math.PI / 2
  cola.scale.set(0.42, 0.5, 1)
  g.add(cola)
  const f = new THREE.Shape()
  f.moveTo(0, 0); f.lineTo(0.17, 0); f.lineTo(0.2, 0.2); f.lineTo(0.12, 0.2); f.closePath()
  const timon = malla(new THREE.ExtrudeGeometry(f, { depth: 0.018, bevelEnabled: false }), terracota, 0.009, 0.05, -0.22)
  timon.rotation.y = Math.PI / 2
  g.add(timon)
  return g
}
