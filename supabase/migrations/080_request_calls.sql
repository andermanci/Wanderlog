-- 080: la videollamada propuesta a cada cliente.
--
-- La llamada va por Google Meet: aquí solo se guarda cuándo es y su enlace.
-- Una por solicitud; al proponer otra se cambia. Mismas reglas que 078: RLS SIN
-- políticas, solo RPC y solo desde el panel. Se va con la solicitud.

create table if not exists public.trip_request_calls (
  request_id  uuid primary key references public.trip_requests(id) on delete cascade,
  cuando      timestamptz not null,
  enlace      text not null check (enlace ~ '^https://meet\.google\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}$')
);

alter table public.trip_request_calls enable row level security;
revoke all on public.trip_request_calls from anon, authenticated;

-- Sin fecha, se quita.
create or replace function public.admin_call_set(p_request uuid, p_cuando timestamptz default null, p_enlace text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.proposal_link_guard();
  if p_cuando is null then
    delete from public.trip_request_calls where request_id = p_request;
    return;
  end if;
  if not exists (select 1 from public.trip_requests r where r.id = p_request and r.status <> 'descartada') then
    raise exception 'Esta solicitud no está en marcha';
  end if;
  insert into public.trip_request_calls (request_id, cuando, enlace) values (p_request, p_cuando, p_enlace)
  on conflict (request_id) do update set cuando = excluded.cuando, enlace = excluded.enlace;
end;
$$;

create or replace function public.admin_calls()
returns table (request_id uuid, cuando timestamptz, enlace text)
language plpgsql security definer stable set search_path = public as $$
begin
  perform public.proposal_link_guard();
  return query
  select x.request_id, x.cuando, x.enlace from public.trip_request_calls x order by x.cuando desc limit 1000;
end;
$$;

revoke all on function public.admin_call_set(uuid, timestamptz, text), public.admin_calls() from public, anon;
grant execute on function public.admin_call_set(uuid, timestamptz, text), public.admin_calls() to authenticated;
