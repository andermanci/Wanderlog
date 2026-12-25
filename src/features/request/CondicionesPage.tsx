import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Card, Notice, Page, Section, Stack } from '@/design'
import { IMPUESTOS, PUBLICADAS, TITULAR } from '@/lib/condiciones'
import { MARCA } from '@/lib/marca'
import { useSiempreClaro } from '@/store/a11yStore'
import { RONDAS } from '../../../supabase/functions/_shared/tarifa'

// Condiciones de los viajes a medida. BORRADOR: mientras PUBLICADAS sea false
// (src/lib/condiciones.ts) solo se ve en local. Lo mismo que dice aquí de los
// 14 días y de la mitad del trabajo lo dice el mensaje del precio (mensajes.ts):
// si cambia uno, hay que cambiar el otro.

const enlace = 'font-medium text-accent-foreground underline underline-offset-4'

/** Un dato del titular o, si falta, el hueco bien visible. */
const Dato = ({ x, falta }: { x: string | null; falta: string }) => x === null ? <mark className="rounded bg-warning/25 px-1 text-foreground">[{falta}]</mark> : <>{x}</>
const Correo = () => TITULAR.correo === null ? <Dato x={null} falta="correo" /> : <a href={`mailto:${TITULAR.correo}`} className={enlace}>{TITULAR.correo}</a>

function Apartado({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <Section title={titulo}>
      <Card className="space-y-3 text-[0.9375rem] leading-relaxed text-muted-foreground [&_dt]:font-semibold [&_dt]:text-foreground [&_strong]:font-semibold [&_strong]:text-foreground">
        {children}
      </Card>
    </Section>
  )
}

const CANCELAR = [
  ['Antes de que empecemos', 'Te devolvemos todo lo que hayas pagado.'],
  ['Hemos empezado, pero aún no tienes la propuesta', 'Te devolvemos la parte de la primera mitad que corresponde al trabajo sin hacer.'],
  ['Ya te hemos entregado la propuesta', 'Nos quedamos la primera mitad, porque ese trabajo está hecho. No pagas la segunda.'],
  ['Ya te hemos entregado el viaje completo', 'El encargo está terminado y se paga entero.'],
]

export function CondicionesPage() {
  useSiempreClaro()
  return (
    <div className="min-h-dvh bg-background pt-safe">
      <Page width="narrow" back={{ to: '/', label: `Volver a ${MARCA}` }} title="Condiciones" subtitle="Cómo funcionan los viajes a medida, qué pagas y qué pasa si cambias de idea.">
        <Stack>
          {!PUBLICADAS && <Notice tone="warning" title="Borrador sin publicar">Solo se ve en local. Falta que lo revise un profesional y rellenar lo que va entre corchetes.</Notice>}

          <Apartado titulo="1. Quiénes somos">
            <p>
              {MARCA} es un servicio de <Dato x={TITULAR.nombre} falta="nombre y apellidos o razón social" />, con NIF <Dato x={TITULAR.nif} falta="número" /> y
              domicilio en <Dato x={TITULAR.domicilio} falta="dirección" />. Puedes escribirnos a <Correo /> o llamarnos al <Dato x={TITULAR.telefono} falta="teléfono" />.
            </p>
            <p>Estas condiciones se aplican cuando nos encargas preparar un viaje. Para encargarlo tienes que ser mayor de edad.</p>
          </Apartado>

          <Apartado titulo="2. Qué hacemos">
            <p>Preparamos tu viaje a medida, a partir de lo que nos cuentas en el formulario. El encargo incluye:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Una propuesta con la ruta, los alojamientos y los precios que hemos encontrado, para que elijas.</li>
              <li>{RONDAS === 2 ? 'Dos' : RONDAS} rondas de cambios sobre esa propuesta.</li>
              <li>El plan día a día, con su mapa, para verlo en el móvil.</li>
              <li>Audioguías de las visitas principales.</li>
              <li>Los enlaces para que hagas tú cada reserva, en el orden en que conviene.</li>
            </ul>
            <p>Usamos inteligencia artificial para buscar, comparar y ordenar el plan. Después lo revisa una persona.</p>
          </Apartado>

          <Apartado titulo="3. Qué no hacemos">
            <p>No vendemos viajes, no reservamos por ti y no cobramos nada en nombre de aerolíneas, hoteles u otras empresas. Tú reservas y pagas a cada una, a tu nombre y con sus condiciones.</p>
            <p>Nuestro precio no incluye los vuelos, el alojamiento, las entradas, los seguros ni los visados.</p>
          </Apartado>

          <Apartado titulo="4. Precio y pagos">
            <p>Te confirmamos el precio por escrito antes de empezar. Es el total, <Dato x={IMPUESTOS} falta="con los impuestos incluidos" />, y no cambia salvo que acordemos contigo un encargo distinto.</p>
            <ol className="list-decimal space-y-1 pl-5">
              <li><strong>Primera mitad:</strong> cuando nos dices que sí. No empezamos hasta recibirla.</li>
              <li><strong>Segunda mitad:</strong> cuando el viaje está listo, justo antes de entregártelo.</li>
            </ol>
            <p>Se paga por <Dato x={TITULAR.pago} falta="transferencia, Bizum u otro medio" />. Rellenar el formulario es gratis y no te compromete a nada.</p>
          </Apartado>

          <Apartado titulo="5. Cambios">
            <p>Una ronda es una lista con todos los cambios que quieres en la propuesta. Entran {RONDAS === 2 ? 'dos' : RONDAS}. Si después hicieran falta más, te diríamos el precio antes y tú decidirías.</p>
            <p>Si con la propuesta ya hecha cambias de destino o de fechas, hay que volver a prepararla desde el principio. Es un encargo nuevo: te daremos otro precio, teniendo en cuenta lo que podamos aprovechar.</p>
            <p>Corregir un error nuestro no gasta ninguna ronda ni tiene coste.</p>
          </Apartado>

          <Apartado titulo="6. Si cancelas">
            <p>Puedes cancelar cuando quieras escribiéndonos a <Correo />. Lo que pagas depende de en qué punto estemos:</p>
            <dl className="divide-y divide-border border-y border-border">
              {CANCELAR.map(([cuando, que]) => <div key={cuando} className="py-3"><dt>{cuando}</dt><dd className="mt-0.5">{que}</dd></div>)}
            </dl>
            <p>Si somos nosotros quienes no podemos hacer tu viaje o terminarlo, te devolvemos todo lo que nos hayas pagado.</p>
            <p>Las reservas que ya hayas hecho las cancelas tú con cada empresa, según sus condiciones.</p>
          </Apartado>

          <Apartado titulo="7. Tu derecho a desistir en 14 días">
            <p>Tienes <strong>14 días naturales</strong>, desde que aceptas el encargo, para desistir sin dar ningún motivo. Basta con que nos lo digas por escrito a <Correo /> antes de que acabe el plazo. Puedes usar el modelo de abajo, pero no es obligatorio.</p>
            <p>No empezamos a trabajar durante esos 14 días salvo que nos lo pidas por escrito. Si nos lo pides:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Puedes desistir igualmente mientras no hayamos terminado, y pagas solo la parte proporcional al trabajo ya hecho. La propuesta entregada equivale a la mitad del encargo.</li>
              <li>Cuando te hayamos entregado el viaje completo, ya no podrás desistir.</li>
            </ul>
            <p>Te devolvemos lo que corresponda en un máximo de 14 días desde que nos avisas, por el mismo medio con el que pagaste y sin gastos para ti.</p>
            <div className="rounded-2xl bg-sunken p-4 text-foreground">
              <p className="font-semibold">Modelo para desistir</p>
              <p className="mt-2">A la atención de <Dato x={TITULAR.nombre} falta="nombre" />, <Dato x={TITULAR.domicilio} falta="dirección" />, <Dato x={TITULAR.correo} falta="correo" />:</p>
              <p className="mt-2">Os comunico que desisto del contrato para preparar mi viaje a (destino), encargado el (fecha).</p>
              <ul className="mt-2">
                <li>Nombre:</li><li>Domicilio:</li><li>Fecha:</li><li>Firma (solo si se envía en papel):</li>
              </ul>
            </div>
          </Apartado>

          <Apartado titulo="8. Reservas y precios de otras empresas">
            <p>Los precios de vuelos, hoteles y entradas son los que vimos el día que los buscamos. Pueden cambiar o agotarse hasta que reserves, y eso no depende de nosotros.</p>
            <p>Antes de pagar cada reserva, comprueba los nombres, las fechas y las condiciones de cancelación. Comprueba también con las fuentes oficiales lo que necesita cada viajero: pasaporte, visado, vacunas y seguro. Te orientamos, pero los requisitos dependen de cada persona y pueden cambiar.</p>
            <p>Cada empresa responde del servicio que te vende. Si un vuelo se cancela o un hotel falla, la reclamación se hace a esa empresa.</p>
          </Apartado>

          <Apartado titulo="9. Durante el viaje y nuestra responsabilidad">
            <p>Puedes escribirnos a <Correo /> si tienes dudas sobre el plan. Contestamos en cuanto podemos, pero no somos un servicio de urgencias ni de asistencia 24 horas. En una emergencia, llama a los servicios del país y a tu seguro.</p>
            <p>Respondemos de nuestro trabajo: si nos equivocamos en el plan, lo corregimos sin coste. Nada de lo que dice aquí limita los derechos que te da la ley como consumidor.</p>
            <p>Los horarios, las obras o el tiempo pueden obligarte a cambiar algo sobre la marcha. Confirma lo importante unos días antes.</p>
          </Apartado>

          <Apartado titulo="10. Datos, reclamaciones y ley">
            <p>Usamos tus datos para preparar el viaje, como explica nuestra <Link to="/privacidad" className={enlace}>página de privacidad</Link>.</p>
            <p>Si algo no te convence, escríbenos a <Correo /> y buscaremos una solución. También tienes hojas de reclamaciones en <Dato x={TITULAR.hojas} falta="dónde se piden" /> y puedes acudir a la oficina de consumo de tu localidad.</p>
            <p>Se aplica la ley española. Si hay que ir a juicio, serán competentes los tribunales de tu domicilio.</p>
          </Apartado>

          <p className="text-sm text-muted-foreground">Estas condiciones valen desde el <Dato x={TITULAR.fecha} falta="fecha" />.</p>
        </Stack>
      </Page>
    </div>
  )
}
