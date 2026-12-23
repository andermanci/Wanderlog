import type { Element, ElementContent, Root } from 'hast'

// Las listas de casillas de una guía (`- [ ] …`) llegan como un <input> apagado
// seguido del texto. Este plugin deja cada punto en dos partes, lo que hay que
// hacer y su detalle, con una clave para recordar si está marcado.

const esTexto = (n: ElementContent | undefined) => n?.type === 'text'
const esEtiqueta = (n: ElementContent | undefined, t: string): n is Element => n?.type === 'element' && n.tagName === t
const enBlanco = (n: ElementContent) => n.type === 'text' && !n.value.trim()

function textoDe(n: ElementContent): string {
  if (n.type === 'text') return n.value
  return n.type === 'element' ? n.children.map(textoDe).join('') : ''
}

const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
// Un punto detrás de una abreviatura no acaba la frase.
const ABREVIATURA = /(?:^|\s)(?:sta|sto|avda|dra|srta|aprox|máx|mín|min|pág|núm|tel|etc|art)$/i

/** Parte «Pasaporte en vigor. El DNI no sirve.» en lo que hay que hacer y el detalle. */
export function partir(texto: string): [string, string] | null {
  for (const m of texto.matchAll(/([.:])\s+(?=\S)/g)) {
    const antes = texto.slice(0, m.index), despues = texto.slice(m.index + m[0].length)
    if (antes.length > 90) return null
    if (antes.trim().length < 4 || !/[\p{L}\d)»%€]{2}$/u.test(antes) || ABREVIATURA.test(antes)) continue
    if (m[1] === '.' && !/^[\p{Lu}\d¿¡«(]/u.test(despues)) continue
    return [antes.trim(), mayuscula(despues)]
  }
  return null
}

function separar(linea: ElementContent[]): [ElementContent[], ElementContent[]] {
  const [primero, ...resto] = linea
  if (esEtiqueta(primero, 'strong') && resto.length) {
    const fin = primero.children.at(-1)
    if (fin?.type === 'text') fin.value = fin.value.replace(/\s*[.:]\s*$/, '')
    const sigue = resto[0]
    if (sigue.type === 'text') sigue.value = mayuscula(sigue.value.replace(/^[\s.:,;–—-]+/, ''))
    return [primero.children, resto.filter((n, i) => i > 0 || textoDe(n) !== '')]
  }
  if (primero?.type === 'text') {
    const p = partir(primero.value)
    if (p) return [[{ type: 'text', value: p[0] }], [{ type: 'text', value: p[1] }, ...resto]]
    // «Reserva la entrada: [web](…)»: los dos puntos caen justo antes del enlace.
    const corte = /^(.{4,90}):\s*$/su.exec(primero.value)
    if (corte && resto.length) return [[{ type: 'text', value: corte[1].trim() }], resto]
  }
  return [linea, []]
}

const parte = (tagName: string, children: ElementContent[]): Element => ({ type: 'element', tagName, properties: {}, children })

function preparar(li: Element, repetidas: Map<string, number>) {
  let hijos = li.children.filter(n => !enBlanco(n))
  let linea: ElementContent[]
  if (esEtiqueta(hijos[0], 'p')) {            // lista con líneas en blanco entre puntos
    linea = hijos[0].children
    hijos = hijos.slice(1)
  } else {
    const bloque = hijos.findIndex(n => n.type === 'element' && ['ul', 'ol', 'p', 'blockquote', 'pre', 'table'].includes(n.tagName))
    const corte = bloque < 0 ? li.children.length : li.children.indexOf(hijos[bloque])
    linea = li.children.slice(0, corte)
    hijos = bloque < 0 ? [] : hijos.slice(bloque)
  }
  const casilla = linea.find(n => esEtiqueta(n, 'input')) as Element | undefined
  linea = linea.filter(n => n !== casilla)
  while (linea.length && enBlanco(linea[0])) linea.shift()
  const inicio = linea[0]
  if (esTexto(inicio) && inicio.type === 'text') inicio.value = inicio.value.trimStart()

  const texto = linea.map(textoDe).join('').replace(/\s+/g, ' ').trim()
  const n = repetidas.get(texto) ?? 0
  repetidas.set(texto, n + 1)
  li.properties.dataClave = n ? `${texto}#${n}` : texto
  li.properties.dataMarcada = !!casilla?.properties.checked

  const [que, detalle] = separar(linea)
  li.children = [parte('span', que), parte('span', detalle), ...hijos]
}

export function rehypeCasillas() {
  return (arbol: Root) => {
    const repetidas = new Map<string, number>()
    const recorrer = (n: Root | Element) => {
      for (const h of n.children) {
        if (h.type !== 'element') continue
        const clases = h.properties.className
        if (h.tagName === 'li' && Array.isArray(clases) && clases.includes('task-list-item')) preparar(h, repetidas)
        recorrer(h)
      }
    }
    recorrer(arbol)
  }
}
