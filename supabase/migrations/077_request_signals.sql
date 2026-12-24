-- 077: en qué punto está cada solicitud, para la portada del panel.
--
-- Solo lee: fechas y estados de la última propuesta, de la respuesta del
-- cliente, del viaje y de lo último que contó Claude. Ni textos ni contacto.
-- Solo desde el panel: el conector (token OAuth) no puede saber qué ha
-- contestado el cliente (072).
create or replace function public.admin_request_signals()
returns table (
  request_id uuid, propuesta_at timestamptz, lista_at timestamptz, accion text,
  compartida boolean, contesto_at timestamptz, avance_at timestamptz, inicio date, fin date
)
language plpgsql security definer stable set search_path = public as $$
begin
  perform public.proposal_link_guard();
  return query
  select r.id, p.updated_at, p.lista_at, p.accion,
         coalesce(l.caduca_at > now(), false),
         case when l.pasada_at is null then l.enviada_at end,
         (select max(a.created_at) from public.trip_request_progress a where a.request_id = r.id),
         t.start_date::date, t.end_date::date
    from public.trip_requests r
    left join lateral (
      select x.id, x.updated_at, x.lista_at, x.accion from public.trip_proposals x
       where x.request_id = r.id order by x.version desc limit 1
    ) p on true
    -- Solo cuenta lo que tenga de la última versión.
    left join public.trip_proposal_links l on l.request_id = r.id and l.proposal_id = p.id
    left join public.trips t on t.id = r.trip_id
   where r.status not in ('nueva', 'descartada')
   order by r.created_at desc
   limit 200;
end;
$$;
revoke all on function public.admin_request_signals() from public, anon;
grant execute on function public.admin_request_signals() to authenticated;
