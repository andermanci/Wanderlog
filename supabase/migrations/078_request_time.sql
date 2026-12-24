-- 078: el tiempo que os lleva cada solicitud, apuntado a mano.
--
-- Sirve para saber a cuánto sale la hora. Mismas reglas que trip_requests
-- (068): RLS SIN políticas y solo RPC. Solo desde el panel: el conector
-- (token OAuth) ni lo ve ni lo cambia. Se va con la solicitud.

create table if not exists public.trip_request_time (
  id          bigint generated always as identity primary key,
  request_id  uuid not null references public.trip_requests(id) on delete cascade,
  fase        text not null check (fase in ('preparar', 'revisar', 'cliente', 'cambios')),
  minutos     int not null check (minutos between 1 and 1440),
  created_at  timestamptz not null default now()
);
create index if not exists trip_request_time_request_idx on public.trip_request_time (request_id, id desc);

alter table public.trip_request_time enable row level security;
revoke all on public.trip_request_time from anon, authenticated;

create or replace function public.admin_time_log(p_request uuid, p_fase text, p_minutos int)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.proposal_link_guard();
  if not exists (select 1 from public.trip_requests r where r.id = p_request and r.status in ('aceptada', 'en_revision', 'entregada')) then
    raise exception 'Primero hay que aceptar la solicitud';
  end if;
  insert into public.trip_request_time (request_id, fase, minutos) values (p_request, p_fase, p_minutos);
end;
$$;

create or replace function public.admin_time_delete(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.proposal_link_guard();
  delete from public.trip_request_time where id = p_id;
end;
$$;

create or replace function public.admin_time(p_request uuid)
returns table (id bigint, fase text, minutos int, created_at timestamptz)
language plpgsql security definer stable set search_path = public as $$
begin
  perform public.proposal_link_guard();
  return query
  select x.id, x.fase, x.minutos, x.created_at
    from public.trip_request_time x where x.request_id = p_request order by x.id desc limit 500;
end;
$$;

-- El total de cada una, para la portada.
create or replace function public.admin_time_totals()
returns table (request_id uuid, minutos bigint)
language plpgsql security definer stable set search_path = public as $$
begin
  perform public.proposal_link_guard();
  return query
  select x.request_id, sum(x.minutos)::bigint from public.trip_request_time x group by x.request_id limit 1000;
end;
$$;

revoke all on function public.admin_time_log(uuid, text, int), public.admin_time_delete(bigint), public.admin_time(uuid), public.admin_time_totals() from public, anon;
grant execute on function public.admin_time_log(uuid, text, int), public.admin_time_delete(bigint), public.admin_time(uuid), public.admin_time_totals() to authenticated;
