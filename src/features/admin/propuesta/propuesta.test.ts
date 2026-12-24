import { describe, expect, it } from 'vitest'
import { cambios, juntar, limpiarPropuesta, limpiarMarcas, obligaARehacer, QUITAR, SIN_MARCAS, total } from '../../../../supabase/functions/_shared/propuesta'
import { comprobar, comprobarTodo, faltanBlogs, faltanHoteles, mejorOrden, situar, type Contexto, type Horario } from '../../../../supabase/functions/_shared/ruta'
import { textoMarcado, textoRespuesta } from '../../../../supabase/functions/_shared/encargo'

// Nueva York, con el hotel en Midtown.
const S = {
  hotel: [40.7549, -73.984], met: [40.7794, -73.9632], guggenheim: [40.783, -73.959], natural: [40.7813, -73.974], columbus: [40.768, -73.9819],
  bateria: [40.7033, -74.017], memorial: [40.7115, -74.0134], wall: [40.7069, -74.0089], brooklyn: [40.7061, -73.9969], dumbo: [40.7033, -73.9881],
} as const
const bl = (sitio: keyof typeof S, hora: string, minutos = 90, extra = {}) => ({ tipo: 'visita', hora, minutos, opciones: [{ titulo: sitio, lat: S[sitio][0], lng: S[sitio][1], place_id: `p-${sitio}`, precio: 10 }], ...extra })
const dia = (fecha: string, bloques: unknown[]) => ({ fecha, titulo: 'x', zona: 'z', bloques })
const buena = {
  titulo: 'NY', resumen: 'r',
  rutas: [{ nombre: 'A', resumen: 'a', noches: [] }, { nombre: 'B', resumen: 'b', noches: [] }],
  fechas: [{ desde: '2027-05-04', hasta: '2027-05-06', nota: '' }, { desde: '2027-05-18', hasta: '2027-05-20', nota: '' }],
  bases: [{ lugar: 'Midtown', desde: '2027-05-04', hasta: '2027-05-06', opciones: [{ titulo: 'H1', lat: S.hotel[0], lng: S.hotel[1], precio: 400 }, { titulo: 'H2', lat: S.hotel[0], lng: S.hotel[1], precio: 300 }] }],
  dias: [
    dia('2027-05-04', [bl('natural', '10:00'), { ...bl('met', '12:15'), opciones: [...bl('met', '12:15').opciones, { titulo: 'Otro museo', lat: S.met[0], lng: S.met[1], precio: 40 }] }, bl('guggenheim', '14:30')]),
    dia('2027-05-05', [bl('bateria', '09:00'), bl('wall', '11:00'), bl('memorial', '13:00')]),
    dia('2027-05-06', [bl('brooklyn', '09:00'), bl('dumbo', '11:00')]),
  ],
  ajustes: [{ titulo: 'Ahorro', detalle: 'd', diferencia: -50 }],
  dinero: [{ concepto: 'Todo', importe: 1000, real: true }],
  preguntas: [{ pregunta: '¿Musical?' }],
}
const ctx: Contexto = { ritmo: 'equilibrado', andar: 'mucho', madrugar: 'si', paraViaje: 1500, exactas: null, noches: 2, fechasCerradas: false }
const graves = (x: unknown, c = ctx, h?: Map<string, Horario>) => comprobar(limpiarPropuesta(x), c, h).filter(a => a.nivel === 'grave').map(a => a.texto)
const con = (dias: unknown[]) => ({ ...buena, dias })

describe('comprobar el recorrido', () => {
  it('un plan bien hecho no tiene ningún aviso', () => {
    expect(comprobar(limpiarPropuesta(buena), ctx)).toEqual([])
  })
  it('caza el rodeo y propone el orden', () => {
    const t = graves(con([dia('2027-05-04', [bl('met', '09:00'), bl('bateria', '12:00'), bl('guggenheim', '15:00'), bl('wall', '18:00')]), ...buena.dias.slice(1)]))
    expect(t.some(x => x.startsWith('Se da un rodeo'))).toBe(true)
  })
  it('caza que se vuelva a la misma zona otro día', () => {
    const t = graves(con([dia('2027-05-04', [bl('met', '10:00'), bl('natural', '12:30')]), dia('2027-05-05', [bl('guggenheim', '10:00'), bl('columbus', '13:00')]), buena.dias[2]]))
    expect(t.some(x => x.includes('misma zona') && x.includes('guggenheim'))).toBe(true)
  })
  it('caza que no dé tiempo, el día que falta y las cuentas que no salen', () => {
    expect(graves(con([dia('2027-05-04', [bl('met', '10:00', 120), bl('bateria', '12:05')]), ...buena.dias.slice(1)])).some(x => x.startsWith('No da tiempo'))).toBe(true)
    expect(graves(con([buena.dias[0], buena.dias[2]]))).toContain('Falta este día en la propuesta.')
    expect(graves(buena, { ...ctx, paraViaje: 900 }).some(x => x.startsWith('Cuesta 1000 €'))).toBe(true)
  })
  it('caza los días casi vacíos cuando se repiten en el mismo sitio', () => {
    const libre = { tipo: 'libre', hora: '10:00', minutos: 200, opciones: [{ titulo: 'Playa' }] }
    expect(graves(con([dia('2027-05-04', [libre]), dia('2027-05-05', [libre]), buena.dias[2]])).some(x => x.includes('sobran noches'))).toBe(true)
  })
  it('horarios: cerrado ese día, fuera de hora, pasada la medianoche y sitio equivocado', () => {
    const h = (x: Partial<Horario>) => new Map([['p-met', { cerrado: false, periodos: [], ...x }]])
    const p = (dia: number, abre: number, cierra: number, cierraDia = dia) => ({ dia, abre, cierra, cierraDia })
    // El 4 de mayo de 2027 es martes.
    expect(graves(buena, ctx, h({ periodos: [p(1, 600, 1020)] }))).toEqual(['«met» cierra los martes.'])
    expect(graves(buena, ctx, h({ periodos: [p(2, 600, 780)] }))[0]).toContain('de 10:00 a 13:00')
    expect(graves(buena, ctx, h({ periodos: [p(2, 600, 60, 3)] }))).toEqual([])
    expect(graves(buena, ctx, h({ periodos: [{ dia: 0, abre: 0 }] }))).toEqual([])
    expect(graves(buena, ctx, h({ cerrado: true }))[0]).toContain('por cerrado')
    expect(graves(buena, ctx, h({ sitio: { lat: 41, lng: -74 } }))[0]).toContain('coordenadas')
  })
  it('un sitio para comer sin ubicación es un fallo, también como alternativa, y la ficha de Google lo sitúa', () => {
    const comer = (...opciones: unknown[]) => limpiarPropuesta(con([buena.dias[0], buena.dias[1], dia('2027-05-06', [bl('brooklyn', '09:00'), { tipo: 'comida', hora: '10:45', minutos: 60, opciones }, bl('dumbo', '12:00')])]))
    const faltan = (p: ReturnType<typeof comer>) => comprobarTodo(p, ctx).filter(a => a.nivel === 'grave' && a.texto.includes('no tiene ubicación')).map(a => a.texto)
    const bien = { titulo: 'Bien', lat: S.dumbo[0], lng: S.dumbo[1] }
    expect(faltan(comer(bien))).toEqual([])
    expect(faltan(comer({ titulo: 'Por el centro' }))).toHaveLength(1)
    expect(faltan(comer(bien, { titulo: 'Otro' }))[0]).toContain('Si se elige «Otro»')
    const p = comer({ titulo: 'Con ficha', place_id: 'p-x' })
    situar(p, new Map([['p-x', { cerrado: false, periodos: [], sitio: { lat: S.dumbo[0], lng: S.dumbo[1] } }]]))
    expect(p.dias[2].bloques[1].opciones[0]).toMatchObject({ lat: S.dumbo[0], lng: S.dumbo[1] })
    expect(faltan(p)).toEqual([])
  })
  it('pide tres blogs de viajeros de webs distintas', () => {
    const f = (...urls: string[]) => faltanBlogs(limpiarPropuesta({ fuentes: urls.map(url => ({ titulo: 'x', url, tipo: 'blog' })) }))
    expect(f('https://a.com/1', 'https://b.com/1', 'https://c.com/1')).toEqual([])
    expect(f('https://a.com/1', 'https://www.a.com/2', 'https://b.com/1')[0]).toMatchObject({ nivel: 'grave', texto: expect.stringContaining('Solo hay 2 blogs') })
    expect(faltanBlogs(limpiarPropuesta({ fuentes: [{ titulo: 'x', url: 'https://a.com', tipo: 'agencia' }, { titulo: 'y', url: 'https://b.com' }] }))[0].texto).toContain('No hay ningún')
  })
  it('pide seis alojamientos por sitio, salvo que ya lo tengan reservado, y guarda hasta diez', () => {
    const p = (n: number) => limpiarPropuesta({ bases: [{ lugar: 'Hue', desde: '2027-05-04', hasta: '2027-05-06', opciones: Array.from({ length: n }, (_, i) => ({ titulo: `H${i}` })) }] })
    expect(faltanHoteles(p(3), [])[0]).toMatchObject({ nivel: 'grave', texto: expect.stringContaining('Hue: solo hay 3 alojamientos') })
    expect(faltanHoteles(p(6), [])).toEqual([])
    expect(faltanHoteles(p(1), ['alojamiento'])).toEqual([])
    expect(p(12).bases[0].opciones).toHaveLength(10)
  })
  it('mejorOrden no mueve lo fijo', () => {
    const x = (n: string, lng: number, fijo = false) => ({ n, punto: { lat: 0, lng }, fijo })
    expect(mejorOrden([x('c', 0.3), x('a', 0.1), x('b', 0.2)], { lat: 0, lng: 0 }, null).orden.map(o => o.n).join('')).toBe('abc')
    expect(mejorOrden([x('c', 0.3, true), x('b', 0.2), x('a', 0.1)], { lat: 0, lng: 0 }, null).orden[0].n).toBe('c')
  })
})

describe('marcar y responder', () => {
  const p = limpiarPropuesta(buena)
  it('suma lo elegido, lo quitado y las ideas activadas', () => {
    expect(total(p, SIN_MARCAS)).toBe(1000)
    expect(total(p, { ...SIN_MARCAS, elige: { b1: 'o2', '2027-05-04/2': 'o2', '2027-05-05/1': QUITAR }, ajustes: ['a1'] })).toBe(1000 - 100 + 30 - 10 - 50)
  })
  it('la respuesta dice solo lo que cambia', () => {
    const m = limpiarMarcas({ elige: { b1: 'o2', '2027-05-05/1': QUITAR }, notas: { '2027-05-06': 'Más tarde' }, preguntas: { q1: 'Sí' }, general: 'Gracias' })
    expect(cambios(p, m)).toEqual([
      'Alojamiento en Midtown: en vez de «H1», prefiero «H2».', 'miércoles 5 de mayo, 09:00: QUITA «bateria».',
      'jueves 6 de mayo, el día entero: Más tarde', 'A tu pregunta «¿Musical?»: Sí', 'En general: Gracias',
    ])
    expect(textoRespuesta('id', 2, p, m, 'crear')).toContain('Ahora sí, crea el viaje')
    expect(textoRespuesta('id', 2, p, SIN_MARCAS, 'crear')).toContain('Me parece bien todo')
  })
  it('Claude puede leer lo marcado sin que se haya respondido', () => {
    const x = textoMarcado(p, limpiarMarcas({ notas: { 'paso-ruta': 'Más playa', b1: 'Con piscina' }, general: 'Un día libre' }))
    for (const t of ['Sobre la ruta: Más playa', 'Alojamiento en Midtown, «H1»: Con piscina', 'En general: Un día libre', 'marcas_revisadas', 'No crees el viaje']) expect(x).toContain(t)
    expect(textoMarcado(p, SIN_MARCAS)).toContain('todavía no ha marcado')
  })
  it('otra ruta u otras fechas obligan a rehacer', () => {
    expect(obligaARehacer(p, SIN_MARCAS)).toBe(false)
    expect(obligaARehacer(p, { ...SIN_MARCAS, ruta: 'r2' })).toBe(true)
    expect(obligaARehacer(p, { ...SIN_MARCAS, fechas: 'f2' })).toBe(true)
  })
  it('guardar por partes junta los días y no pierde lo anterior', () => {
    const q = juntar(p, { dias: [dia('2027-05-05', [bl('met', '10:00')])], titulo: 'Nuevo' }, ['2027-05-06'])
    expect(q.dias.map(d => d.bloques.length)).toEqual([3, 1])
    expect([q.titulo, q.resumen, q.bases.length]).toEqual(['Nuevo', 'r', 1])
  })
  it('basura y enlaces peligrosos no pasan', () => {
    for (const x of [null, 3, [], { dias: 'x', bases: [1], rutas: {} }, { dias: [{ fecha: '2027-13-40' }] }]) expect(limpiarPropuesta(x).dias).toEqual([])
    const q = limpiarPropuesta({ transportes: [{ titulo: 'V', opciones: [{ titulo: 'x', enlace: 'javascript:alert(1)', lat: 200, lng: 3 }] }] })
    expect(q.transportes[0].opciones[0]).toMatchObject({ enlace: null, lat: null, lng: null })
    expect(limpiarMarcas({ elige: [1], notas: null, ajustes: 'a' })).toEqual(SIN_MARCAS)
  })
})
