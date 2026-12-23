import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Eye, Lock, MapPinOff } from 'lucide-react'
import { Button, Empty, Notice, Spinner } from '@/design'
import { supabase } from '@/lib/supabase'
import { useSiempreClaro } from '@/store/a11yStore'
import type { ClientProposal } from '@/types/database'
import { limpiarMarcas, limpiarPropuesta, type Accion, type Marcas } from '../../../supabase/functions/_shared/propuesta'
import { Asistente } from '../admin/propuesta/Asistente'
import { FotosCopiadas, clavesDe } from '../admin/propuesta/fotos'
import { MisCambios } from '../admin/propuesta/MisCambios'
import { Repaso } from '../admin/propuesta/Repaso'

/** La propuesta que ve y contesta el cliente, sin cuenta: vale con el enlace. */
export function ClientProposalPage() {
  useSiempreClaro()
  const { token = '' } = useParams<{ token: string }>()
  // Bajo 'admin' para que no se guarde en el dispositivo. Sin refrescos: pisarían lo que está marcando.
  const q = useQuery({
    queryKey: ['admin', 'cliente', token], staleTime: Infinity, refetchOnWindowFocus: false, refetchOnReconnect: false,
    queryFn: async (): Promise<ClientProposal | null> => {
      const { data, error } = await supabase.rpc('client_proposal', { p_token: token })
      if (error) throw error
      return data as ClientProposal | null
    },
  })
  if (q.isPending) return <div className="grid min-h-svh place-items-center bg-background"><Spinner /></div>
  if (q.isError) return <Centro><Notice tone="danger" title="No se ha podido abrir tu propuesta" action={<Button variant="outline" size="sm" onClick={() => q.refetch()}>Reintentar</Button>}>Revisa la conexión e inténtalo otra vez.</Notice></Centro>
  if (!q.data) return <Centro><Empty icon={MapPinOff} title="Este enlace ya no funciona" description="Puede que haya caducado o que tengas uno más nuevo. Escríbenos y te mandamos otro." /></Centro>
  return <Propuesta key={q.data.id} token={token} f={q.data} />
}

const Centro = ({ children }: { children: React.ReactNode }) => <main className="grid min-h-svh place-items-center bg-background p-5"><div className="w-full max-w-lg">{children}</div></main>

function Propuesta({ token, f }: { token: string; f: ClientProposal }) {
  const p = useMemo(() => limpiarPropuesta(f.content), [f.content]), pais = f.destino || 'Destino por decidir'
  const [enviada, setEnviada] = useState(!!f.enviada_at)
  const { data: claves } = useQuery({
    queryKey: ['admin', 'cliente', token, 'fotos', f.id], staleTime: Infinity, retry: 1,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('client_proposal_photos', { p_token: token, p_claves: clavesDe(p, pais) })
      return new Set<string>(error ? [] : data)
    },
  })
  const fotos = useMemo(() => ({ de: f.fotos_de, claves }), [f.fotos_de, claves])
  const cerrada = f.cerrada || f.mia

  async function guardarEn(m: Marcas, accion?: Accion) {
    const { error } = await supabase.rpc('client_proposal_answer', { p_token: token, p_proposal: f.id, p_marcas: m, p_enviar: !!accion })
    if (error) {
      // Se ha cerrado o hay otra versión mientras la miraba: que sepa por qué no se guarda.
      if (error.code === 'P0001' && !accion) toast.error(error.message)
      throw error
    }
    setEnviada(!!accion)
    // El aviso es un extra: la respuesta ya está guardada y se ve en el panel.
    if (accion) void supabase.functions.invoke('proposal-reply', { body: { token } }).catch(() => {})
  }

  return (
    <FotosCopiadas.Provider value={fotos}>
      {f.mia
        ? <Franja icono={Eye}>Así la ve el cliente. Aquí no puedes marcar nada: hazlo desde el panel.</Franja>
        : f.cerrada && <Franja icono={Lock}>Esta propuesta ya está cerrada. Si preparamos otra, la verás en este mismo enlace.</Franja>}
      <Asistente
        cliente p={p} inicial={limpiarMarcas(f.marcas)} lista cerrada={cerrada} pais={pais} vista={f.guardada_at} guardarEn={guardarEn}
        cabecera={e => <MisCambios p={p} error={e.guardado === 'error'} asegurar={e.asegurar} />}
        repaso={e => <Repaso p={p} suma={e.suma} tope={null} ir={e.ir} respondida={enviada && e.guardado === 'si'} guardar={e.guardar} />}
      />
    </FotosCopiadas.Provider>
  )
}

const Franja = ({ icono: Icono, children }: { icono: typeof Eye; children: React.ReactNode }) => (
  <p className="flex items-center justify-center gap-2.5 bg-foreground px-5 py-3 text-sm text-background"><Icono className="size-4 shrink-0" aria-hidden="true" />{children}</p>
)
