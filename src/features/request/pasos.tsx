import {
  Baby, BedDouble, Building2, Camera, Castle, Compass, FerrisWheel, Footprints, Gauge, Heart, House, Landmark, Leaf,
  MoonStar, Mountain, PawPrint, Ship, ShoppingBasket, Snowflake, Sparkles, Sprout, Sun, Tent, TreePalm, TreePine, User, Users, Waves, Wind, type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Checkbox, Field, Input, Segmented, Select, SwitchRow, Textarea } from '@/design'
import {
  ALOJAMIENTO, ANDAR, CAMBIOS, COMIDA, FAMOSOS, FLEXIBLE, INCLUYE, INTERESES, MADRUGAR, MAX_ADULTOS, MAX_MENORES, MAX_NOCHES, MAX_TEXTO, OCASION, PRIORIDAD, RELACION, RESERVADO, RITMO,
  TRANSPORTE, VUELOS, ZONA, nombreMes, type Opcion, type Paso, type Respuestas,
} from '../../../supabase/functions/_shared/tripRequest'
import { cn } from '@/lib/utils'
import { BuscadorDestino } from './BuscadorDestino'
import { POPULARES } from './destinos'
import { Contador, Ficha, Grupo, Tarjeta } from './piezas'

interface PasoProps { r: Respuestas; poner: (cambio: Partial<Respuestas>) => void; hoy: string }


const alternar = (l: string[], id: string) => l.includes(id) ? l.filter(x => x !== id) : [...l, id]

function Fichas({ opciones, valor, onChange }: { opciones: Opcion[]; valor: string; onChange: (v: string) => void }) {
  return <div className="flex flex-wrap gap-2">{opciones.map(o => <Ficha key={o.id} activa={valor === o.id} onClick={() => onChange(valor === o.id ? '' : o.id)}>{o.label}</Ficha>)}</div>
}
function FichasVarias({ opciones, valor, onChange }: { opciones: Opcion[]; valor: string[]; onChange: (v: string[]) => void }) {
  return <div className="flex flex-wrap gap-2">{opciones.map(o => <Ficha key={o.id} activa={valor.includes(o.id)} onClick={() => onChange(alternar(valor, o.id))}>{o.label}</Ficha>)}</div>
}

function PasoDestino({ r, poner }: PasoProps) {
  return (
    <>
      <BuscadorDestino
        grande etiqueta="Destino" placeholder="Japón, Roma, los fiordos…"
        valor={r.destinoModo === 'sorpresa' ? '' : r.destino}
        onChange={destino => poner({ destino, destinoModo: destino.trim() ? 'sitio' : null })}
      />
      <div className="flex flex-wrap gap-2">
        {POPULARES.map(n => <Ficha key={n} activa={r.destinoModo === 'sitio' && r.destino === n} onClick={() => poner({ destino: n, destinoModo: 'sitio' })}>{n}</Ficha>)}
      </div>
      <Tarjeta
        activa={r.destinoModo === 'sorpresa'} icono={Sparkles} titulo="No lo sé todavía" nota="Contadnos cómo sois y os proponemos sitios"
        onClick={() => poner(r.destinoModo === 'sorpresa' ? { destinoModo: null } : { destinoModo: 'sorpresa', destino: '' })}
      />
      {r.destinoModo === 'sitio' && (
        <Field label="¿Algún otro sitio en la misma ruta?" optional>
          <Input maxLength={300} value={r.otrosDestinos} onChange={e => poner({ otrosDestinos: e.target.value })} placeholder="Por ejemplo, Hakone y Nara" />
        </Field>
      )}
    </>
  )
}

function PasoSalida({ r, poner }: PasoProps) {
  return (
    <>
      <BuscadorDestino grande etiqueta="Ciudad de salida" placeholder="Bilbao, Madrid…" valor={r.salida} onChange={salida => poner({ salida })} />
      <Grupo titulo="¿Tenéis algo reservado ya?">
        <FichasVarias opciones={RESERVADO} valor={r.reservado} onChange={v => {
          // «Nada todavía» no convive con lo demás.
          const nueva = v.find(x => !r.reservado.includes(x))
          poner({ reservado: nueva === 'nada' ? ['nada'] : v.filter(x => x !== 'nada' || !nueva) })
        }} />
      </Grupo>
      {!r.reservado.includes('vuelos') && (
        <Grupo titulo="Si hay que volar"><FichasVarias opciones={VUELOS} valor={r.vuelos} onChange={vuelos => poner({ vuelos })} /></Grupo>
      )}
      {r.reservado.some(x => x !== 'nada') && (
        <Field label="¿Qué tenéis exactamente?" optional hint="Horarios, hotel, zona… lo que ya no se pueda mover.">
          <Textarea maxLength={MAX_TEXTO} value={r.reservadoDetalle} onChange={e => poner({ reservadoDetalle: e.target.value })} />
        </Field>
      )}
    </>
  )
}

const ICONO_MES: LucideIcon[] = [Snowflake, Snowflake, Sprout, Sprout, Sprout, Sun, Sun, Sun, Wind, Wind, Wind, Snowflake]

function PasoFechas({ r, poner, hoy }: PasoProps) {
  const meses = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)) - 1 + i, 1))
    return d.toISOString().slice(0, 7)
  })
  return (
    <>
      <Segmented
        block label="Tipo de fechas" value={r.fechasModo} onChange={fechasModo => poner({ fechasModo })}
        options={[{ value: 'flexibles', label: 'Más o menos' }, { value: 'exactas', label: 'Fechas cerradas' }]}
      />
      {r.fechasModo === 'flexibles' ? (
        <>
          <Grupo titulo="¿En qué mes?">
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {meses.map(m => {
                const Icono = ICONO_MES[Number(m.slice(5)) - 1], [nombre, ano] = nombreMes(m).split(' '), activo = r.mes === m
                return (
                  <button key={m} type="button" aria-pressed={activo} aria-label={nombreMes(m)} onClick={() => poner({ mes: m })}
                    className={cn('flex flex-col items-center gap-1 rounded-2xl border px-1 py-3 transition-[background-color,border-color,transform] duration-150 active:scale-[0.96]',
                      activo ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card shadow-card hover:border-border-strong')}>
                    <Icono className="size-5" strokeWidth={1.75} aria-hidden="true" />
                    <span className="text-sm font-semibold capitalize">{nombre.slice(0, 3)}</span>
                    <span className={cn('text-2xs tabular-nums', !activo && 'text-muted-foreground')}>{ano}</span>
                  </button>
                )
              })}
            </div>
          </Grupo>
          <Contador etiqueta="Noches" nota="Más o menos" valor={r.noches} min={1} max={MAX_NOCHES} onChange={noches => poner({ noches })} />
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Ida"><Input type="date" min={hoy} value={r.desde} onChange={e => poner({ desde: e.target.value })} /></Field>
          <Field label="Vuelta"><Input type="date" min={r.desde || hoy} value={r.hasta} onChange={e => poner({ hasta: e.target.value })} /></Field>
        </div>
      )}
      <Grupo titulo="Si otras fechas salen mucho mejor, ¿podríais moveros?">
        <Fichas opciones={FLEXIBLE} valor={r.flexible} onChange={flexible => poner({ flexible })} />
      </Grupo>
    </>
  )
}

const ICONO_RELACION: Record<string, LucideIcon> = { pareja: Heart, familia: Baby, amigos: Users, solo: User }

function PasoGrupo({ r, poner }: PasoProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        {RELACION.map(o => (
          <Tarjeta key={o.id} apilada activa={r.relacion === o.id} icono={ICONO_RELACION[o.id]} titulo={o.label}
            onClick={() => poner({ relacion: r.relacion === o.id ? '' : o.id, ...(o.id === 'solo' && r.relacion !== 'solo' ? { adultos: 1, menores: [] } : {}) })} />
        ))}
      </div>
      <div className="divide-y divide-border">
        <Contador etiqueta="Adultos" valor={r.adultos} min={1} max={MAX_ADULTOS} onChange={adultos => poner({ adultos })} />
        <Contador etiqueta="Menores" nota="De 0 a 17 años" valor={r.menores.length} min={0} max={MAX_MENORES}
          onChange={n => poner({ menores: n > r.menores.length ? [...r.menores, -1] : r.menores.slice(0, n) })} />
      </div>
      {r.menores.length > 0 && (
        <Grupo titulo="¿Qué edad tienen?">
          <div className="grid grid-cols-3 gap-2">
            {r.menores.map((e, i) => (
              <Select key={i} aria-label={`Edad del menor ${i + 1}`} value={e} onChange={ev => poner({ menores: r.menores.map((x, j) => j === i ? Number(ev.target.value) : x) })}>
                <option value={-1} disabled>Edad</option>
                {Array.from({ length: 18 }, (_, a) => <option key={a} value={a}>{a === 0 ? 'Bebé' : a === 1 ? '1 año' : `${a} años`}</option>)}
              </Select>
            ))}
          </div>
        </Grupo>
      )}
      <Grupo titulo="¿Celebráis algo?"><Fichas opciones={OCASION} valor={r.ocasion} onChange={ocasion => poner({ ocasion })} /></Grupo>
      {r.adultos + r.menores.length > 2 && (
        <SwitchRow label="Algún rato iremos por separado" description="Preparamos planes distintos para cada grupo" checked={r.porLibre} onCheckedChange={porLibre => poner({ porLibre })} />
      )}
    </>
  )
}

const ICONO_ALOJAMIENTO: Record<string, LucideIcon> = { hotel: BedDouble, apartamento: Building2, rural: House, resort: TreePalm, camping: Tent }

function PasoAlojamiento({ r, poner }: PasoProps) {
  return (
    <>
      <div className="space-y-2.5">
        {ALOJAMIENTO.map(o => (
          <Tarjeta key={o.id} activa={r.alojamiento.includes(o.id)} icono={ICONO_ALOJAMIENTO[o.id]} titulo={o.label} nota={o.nota}
            onClick={() => poner({ alojamiento: alternar(r.alojamiento, o.id) })} />
        ))}
      </div>
      <Grupo titulo="¿En qué zona?"><Fichas opciones={ZONA} valor={r.zona} onChange={zona => poner({ zona })} /></Grupo>
      <Grupo titulo="¿Cambiar de alojamiento durante el viaje?"><Fichas opciones={CAMBIOS} valor={r.cambios} onChange={cambios => poner({ cambios })} /></Grupo>
    </>
  )
}

function PasoPresupuesto({ r, poner }: PasoProps) {
  const persona = r.presupuestoTipo === 'persona', max = persona ? 6000 : 15000, personas = r.adultos + r.menores.length
  const euros = (n: number) => n.toLocaleString('es-ES', { useGrouping: true })
  const valor = Math.min(r.presupuesto, max), tope = r.presupuesto >= max
  return (
    <>
      <Segmented
        block label="Cómo contar el presupuesto" value={r.presupuestoTipo}
        onChange={t => poner({ presupuestoTipo: t, presupuesto: t === 'persona' ? Math.min(r.presupuesto, 6000) : r.presupuesto })}
        options={[{ value: 'total', label: 'En total' }, { value: 'persona', label: 'Por persona' }, { value: 'orientad', label: 'Orientadme' }]}
      />
      {r.presupuestoTipo === 'orientad' ? (
        <p className="rounded-2xl bg-sunken p-5 text-[0.9375rem] leading-relaxed text-muted-foreground">Sin problema. Os contaremos cuánto suele costar un viaje así y lo ajustamos juntos.</p>
      ) : (
        <div>
          <p className="text-center font-serif text-6xl font-medium tracking-tight tabular-nums">{euros(valor)}<span className="ml-1.5 text-3xl text-muted-foreground">€{tope && ' o más'}</span></p>
          <p className="mt-1 text-center text-sm text-muted-foreground">
            {persona ? 'por persona' : `para ${personas === 1 ? 'ti' : `los ${personas}`}`}
          </p>
          <input
            type="range" min={persona ? 200 : 300} max={max} step={100} value={valor} aria-label="Presupuesto en euros"
            aria-valuetext={`${euros(valor)} euros${tope ? ' o más' : ''}`}
            onChange={e => poner({ presupuesto: Number(e.target.value) })}
            className="mt-6 h-11 w-full cursor-pointer accent-primary"
          />
        </div>
      )}
      {r.presupuestoTipo !== 'orientad' && <Grupo titulo="¿Qué entra en ese dinero?"><FichasVarias opciones={INCLUYE} valor={r.incluye} onChange={incluye => poner({ incluye })} /></Grupo>}
      <Grupo titulo="Si no llega para todo, ¿qué es lo primero?"><FichasVarias opciones={PRIORIDAD} valor={r.prioridad} onChange={prioridad => poner({ prioridad })} /></Grupo>
    </>
  )
}

const ICONO_RITMO: Record<string, LucideIcon> = { tranquilo: Leaf, equilibrado: Compass, intenso: Gauge }

function PasoRitmo({ r, poner }: PasoProps) {
  return (
    <>
      <div className="space-y-2.5">
        {RITMO.map(o => <Tarjeta key={o.id} activa={r.ritmo === o.id} icono={ICONO_RITMO[o.id]} titulo={o.label} nota={o.nota} onClick={() => poner({ ritmo: o.id })} />)}
      </div>
      <Grupo titulo="¿Madrugar?"><Fichas opciones={MADRUGAR} valor={r.madrugar} onChange={madrugar => poner({ madrugar })} /></Grupo>
      <Grupo titulo="¿Cuánto os gusta andar?"><Fichas opciones={ANDAR} valor={r.andar} onChange={andar => poner({ andar })} /></Grupo>
      <Grupo titulo="¿Cómo preferís moveros?"><FichasVarias opciones={TRANSPORTE} valor={r.transporte} onChange={transporte => poner({ transporte })} /></Grupo>
    </>
  )
}

const ICONO_INTERES: Record<string, LucideIcon> = {
  playa: Waves, montana: Mountain, naturaleza: TreePine, cultura: Landmark, historia: Castle, mercados: ShoppingBasket,
  parques: FerrisWheel, aventura: Footprints, relax: Leaf, animales: PawPrint, barco: Ship, noche: MoonStar,
}

function PasoGustos({ r, poner }: PasoProps) {
  const texto = (k: 'imprescindibles' | 'evitar' | 'conocidos' | 'recuerdo', label: string, placeholder: string) => (
    <Field label={label} optional><Textarea rows={2} maxLength={MAX_TEXTO} value={r[k]} placeholder={placeholder} onChange={e => poner({ [k]: e.target.value })} /></Field>
  )
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        {INTERESES.map(o => <Tarjeta key={o.id} apilada activa={r.intereses.includes(o.id)} icono={ICONO_INTERES[o.id] ?? Camera} titulo={o.label} onClick={() => poner({ intereses: alternar(r.intereses, o.id) })} />)}
      </div>
      <Grupo titulo="¿Qué sitios preferís?"><Fichas opciones={FAMOSOS} valor={r.famosos} onChange={famosos => poner({ famosos })} /></Grupo>
      {texto('imprescindibles', 'Lo que tenéis que ver sí o sí', 'Un sitio, un espectáculo, un restaurante…')}
      {texto('evitar', '¿Algo que queráis evitar?', 'Colas, museos largos, alturas…')}
      {texto('conocidos', '¿Ya habéis estado? ¿Qué conocéis?', 'Para no repetir')}
      {texto('recuerdo', 'Un viaje que os encantó, y por qué', 'Es lo que más nos ayuda a acertar')}
    </>
  )
}

function PasoComida({ r, poner }: PasoProps) {
  return (
    <>
      <FichasVarias opciones={COMIDA} valor={r.comida} onChange={comida => poner({ comida })} />
      <Field label="Alergias o dietas" optional><Input maxLength={500} value={r.dieta} placeholder="Celiaquía, vegetariano, frutos secos…" onChange={e => poner({ dieta: e.target.value })} /></Field>
      <Field label="¿Alguien necesita que algo sea más accesible?" optional><Input maxLength={500} value={r.movilidad} placeholder="Carrito, silla de ruedas, pocas escaleras…" onChange={e => poner({ movilidad: e.target.value })} /></Field>
      {(r.dieta.trim() || r.movilidad.trim()) && (
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-sunken p-4 text-sm leading-relaxed">
          <Checkbox checked={r.consienteSalud} onCheckedChange={consienteSalud => poner({ consienteSalud })} />
          <span>Doy permiso para guardar estos datos, que pueden ser de salud, y usarlos solo para preparar este viaje. Si son de otra persona, tengo su permiso.</span>
        </label>
      )}
    </>
  )
}

function PasoContacto({ r, poner }: PasoProps) {
  return (
    <>
      <div className="grid gap-4">
        <Field label="Nombre"><Input autoComplete="name" maxLength={120} value={r.nombre} onChange={e => poner({ nombre: e.target.value })} /></Field>
        <Field label="Correo"><Input type="email" inputMode="email" autoComplete="email" maxLength={200} value={r.correo} onChange={e => poner({ correo: e.target.value })} /></Field>
        <Field label="Teléfono" optional hint="Solo si preferís que os escribamos por WhatsApp."><Input type="tel" autoComplete="tel" maxLength={40} value={r.telefono} onChange={e => poner({ telefono: e.target.value })} /></Field>
        <Field label="¿Algo más que debamos saber?" optional><Textarea maxLength={MAX_TEXTO} value={r.comentarios} onChange={e => poner({ comentarios: e.target.value })} /></Field>
      </div>
      <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
        <Checkbox checked={r.privacidad} onCheckedChange={privacidad => poner({ privacidad })} />
        <span>He leído la <Link to="/privacidad" target="_blank" className="font-medium text-accent-foreground underline underline-offset-4">política de privacidad</Link> y acepto que uséis estos datos para preparar mi propuesta.</span>
      </label>
    </>
  )
}

const PANTALLAS: Record<Paso, (p: PasoProps) => React.ReactNode> = {
  destino: PasoDestino, salida: PasoSalida, fechas: PasoFechas, grupo: PasoGrupo, alojamiento: PasoAlojamiento,
  presupuesto: PasoPresupuesto, ritmo: PasoRitmo, gustos: PasoGustos, comida: PasoComida, contacto: PasoContacto,
}

/** Las preguntas de un paso. */
export function PantallaPaso({ paso, ...p }: PasoProps & { paso: Paso }) {
  const Pantalla = PANTALLAS[paso]
  return <Pantalla {...p} />
}
