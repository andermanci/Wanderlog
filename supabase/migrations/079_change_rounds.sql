-- Por qué ronda de cambios va cada solicitud. Se cuenta sola: una ronda es una
-- versión que el cliente contestó, se pasó a la selección propia y se mandó
-- rehacer. El ajuste es para lo que no pasa por el enlace (cambios que llegan
-- por correo) o no debe contar (corregir un error nuestro).

alter table public.trip_proposals add column if not exists cliente_at timestamptz;
alter table public.trip_requests add column if not exists rondas_ajuste smallint not null default 0;

create or replace function public.admin_proposal_taken(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_proposal uuid;
begin
  perform public.proposal_link_guard();
  update public.trip_proposal_links set pasada_at = now()
   where request_id = p_request and enviada_at is not null returning proposal_id into v_proposal;
  update public.trip_proposals set cliente_at = now() where id = v_proposal;
end;
$$;

create or replace function public.rounds_counted(p_request uuid)
returns int language sql security definer stable set search_path = public as $$
  select count(*)::int from public.trip_proposals
   where request_id = p_request and cliente_at is not null and accion = 'rehacer';
$$;
revoke all on function public.rounds_counted(uuid) from public, anon, authenticated;

create or replace function public.admin_rounds(p_request uuid)
returns int language plpgsql security definer stable set search_path = public as $$
begin
  perform public.proposal_link_guard();
  return (select greatest(0, public.rounds_counted(r.id) + r.rondas_ajuste) from public.trip_requests r where r.id = p_request);
end;
$$;

create or replace function public.admin_rounds_set(p_request uuid, p_total int)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.proposal_link_guard();
  if p_total is null or p_total not between 0 and 20 then raise exception 'Ese número de rondas no vale'; end if;
  update public.trip_requests set rondas_ajuste = p_total - public.rounds_counted(id), updated_at = now() where id = p_request;
  if not found then raise exception 'Solicitud no encontrada'; end if;
end;
$$;

revoke all on function public.admin_rounds(uuid), public.admin_rounds_set(uuid, int) from public, anon;
grant execute on function public.admin_rounds(uuid), public.admin_rounds_set(uuid, int) to authenticated;
