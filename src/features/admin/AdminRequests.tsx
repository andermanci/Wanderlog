import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Inbox } from 'lucide-react'
import { Badge, Button, Card, Empty, Notice, Page, Select } from '@/design'
import { PAGINA, useAdminRequests } from '@/lib/queries/admin'
import { formatDate } from '@/lib/utils'
import type { RequestStatus } from '@/types/database'
import { textoDestino, textoFechas, textoGrupo, textoPresupuesto } from '../../../supabase/functions/_shared/tripRequest'
import { Paginacion, TablaSkeleton } from './piezas'
import { ESTADOS } from './solicitudes'

export function AdminRequestsPage() {
  const [estado, setEstado] = useState<RequestStatus | ''>('')
  const [page, setPage] = useState(0)
  const { data, isLoading, isError, refetch } = useAdminRequests(estado, page)

  function filtrar(v: string) {
    setEstado(v as RequestStatus | '')
    setPage(0)
  }

  return (
    <Page title="Solicitudes" subtitle="Viajes a medida que han pedido desde la web. No se prepara nada hasta que aceptas." width="wide">
      <div className="mb-4 max-w-56">
        <Select aria-label="Filtrar por estado" value={estado} onChange={e => filtrar(e.target.value)}>
          <option value="">Todas</option>
          {Object.entries(ESTADOS).map(([id, e]) => <option key={id} value={id}>{e.label}</option>)}
        </Select>
      </div>

      {isLoading ? (
        <TablaSkeleton />
      ) : isError ? (
        // Un fallo no puede parecer «no hay solicitudes»: sería un cliente perdido.
        <Notice tone="danger" title="No se han podido cargar las solicitudes" action={<Button variant="outline" size="sm" onClick={() => refetch()}>Reintentar</Button>} />
      ) : !data?.filas.length ? (
        <Empty
          icon={Inbox}
          title={estado ? 'Ninguna en ese estado' : 'Todavía no hay solicitudes'}
          description={estado ? 'Prueba con otro estado.' : 'Cuando alguien rellene el formulario, aparecerá aquí y te llegará un correo.'}
        >
          {estado
            ? <Button variant="outline" onClick={() => filtrar('')}>Ver todas</Button>
            : <Button asChild variant="outline"><Link to="/solicitar">Ver el formulario</Link></Button>}
        </Empty>
      ) : (
        <>
          <ul className="space-y-2">
            {data.filas.map(s => (
              <li key={s.id}>
                <Card asChild interactive pad="sm">
                  <Link to={`/admin/solicitudes/${s.id}`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="title-card truncate">{textoDestino(s.answers)}</p>
                        <p className="truncate text-sm text-muted-foreground">{s.nombre}</p>
                      </div>
                      <Badge tone={ESTADOS[s.status].tone} solid={s.status === 'nueva'} className="shrink-0">{ESTADOS[s.status].label}</Badge>
                    </div>
                    <p className="mt-2 text-sm">{textoFechas(s.answers)}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {textoGrupo(s.answers)} · {textoPresupuesto(s.answers)} · recibida el {formatDate(s.created_at, "d MMM 'a las' HH:mm")}
                    </p>
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
          <Paginacion page={page} total={data.total} porPagina={PAGINA} onChange={setPage} unidad="solicitudes" />
        </>
      )}
    </Page>
  )
}
