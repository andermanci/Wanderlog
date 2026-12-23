-- 071: propuestas de viaje.
--
-- Entre aceptar una solicitud y crear el viaje hay un paso más: Claude deja una
-- propuesta, quien administra marca lo que prefiere y con eso se crea el viaje.
--
-- Mismas reglas que trip_requests (068): RLS SIN políticas y solo RPC con
-- admin_guard(). El conector (token OAuth) escribe la propuesta, pero NO puede
-- contestarla: la respuesta es una decisión de una persona.
--
-- Cada propuesta terminada es una versión que ya no cambia. La siguiente que
-- guarde Claude abre otra versión.

create table if not exists public.trip_proposals (
  id            uuid primary key default gen_random_uuid(),
  request_id    uuid not null references public.trip_requests(id) on delete cascade,
  version       int not null,
  content       jsonb not null check (jsonb_typeof(content) = 'object' and pg_column_size(content) < 1000000),
  lista_at      timestamptz,              -- null = Claude la está preparando
  marcas        jsonb not null default '{}'::jsonb
                check (jsonb_typeof(marcas) = 'object' and pg_column_size(marcas) < 200000),
  accion        text check (accion in ('crear', 'rehacer')),
  respondida_at timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (request_id, version)
);

alter table public.trip_proposals enable row level security;
revoke all on public.trip_proposals from anon, authenticated;

-- La última versión de una solicitud.
create or replace function public.admin_proposal(p_request uuid)
returns table (
  id uuid, version int, content jsonb, lista_at timestamptz, marcas jsonb,
  accion text, respondida_at timestamptz, created_at timestamptz, updated_at timestamptz
)
language plpgsql
security definer
stable
set search_path = public
as $$
begin
  perform public.admin_guard();
  return query
  select p.id, p.version, p.content, p.lista_at, p.marcas, p.accion, p.respondida_at, p.created_at, p.updated_at
    from public.trip_proposals p
    join public.trip_requests r on r.id = p.request_id
   where p.request_id = p_request
     and r.status in ('aceptada', 'en_revision', 'entregada')
   order by p.version desc
   limit 1;
end;
$$;

revoke all on function public.admin_proposal(uuid) from public, anon;
grant execute on function public.admin_proposal(uuid) to authenticated;

-- Guarda el borrador, o abre una versión nueva si la última ya estaba lista.
create or replace function public.admin_proposal_save(p_request uuid, p_content jsonb, p_lista boolean default false)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v public.trip_proposals;
  v_version int;
begin
  perform public.admin_guard();

  -- El candado sobre la solicitud pone en fila dos guardados a la vez.
  select r.status into v_status from public.trip_requests r where r.id = p_request for update;
  if v_status is null or v_status not in ('aceptada', 'en_revision', 'entregada') then
    raise exception 'Solicitud no encontrada';
  end if;
  if v_status = 'entregada' then
    raise exception 'Esa solicitud ya está entregada al cliente';
  end if;

  select * into v from public.trip_proposals p where p.request_id = p_request order by p.version desc limit 1;
  if v.id is null or v.lista_at is not null then
    v_version := coalesce(v.version, 0) + 1;
    insert into public.trip_proposals (request_id, version, content, lista_at)
    values (p_request, v_version, p_content, case when p_lista then now() end);
  else
    v_version := v.version;
    update public.trip_proposals set
      content = p_content, lista_at = case when p_lista then now() end, updated_at = now()
    where id = v.id;
  end if;
  update public.trip_requests set updated_at = now() where id = p_request;
  return v_version;
end;
$$;

revoke all on function public.admin_proposal_save(uuid, jsonb, boolean) from public, anon;
grant execute on function public.admin_proposal_save(uuid, jsonb, boolean) to authenticated;

-- Lo que se marca en el panel. Sin p_accion solo se guarda lo marcado, y si ya
-- se había respondido hay que volver a responder: lo copiado ya no vale.
create or replace function public.admin_proposal_answer(p_id uuid, p_marcas jsonb, p_accion text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.trip_proposals;
begin
  perform public.admin_guard();
  if (auth.jwt() ->> 'client_id') is not null then
    raise exception 'La propuesta solo se contesta desde el panel' using errcode = '42501';
  end if;
  select * into v from public.trip_proposals p where p.id = p_id for update;
  if v.id is null then raise exception 'Propuesta no encontrada'; end if;
  if v.lista_at is null then raise exception 'La propuesta todavía no está terminada'; end if;
  if exists (select 1 from public.trip_proposals p where p.request_id = v.request_id and p.version > v.version) then
    raise exception 'Hay una propuesta más nueva. Recarga la página';
  end if;
  update public.trip_proposals set
    marcas = p_marcas, accion = p_accion,
    respondida_at = case when p_accion is not null then now() end,
    updated_at = now()
  where id = p_id;
end;
$$;

revoke all on function public.admin_proposal_answer(uuid, jsonb, text) from public, anon;
grant execute on function public.admin_proposal_answer(uuid, jsonb, text) to authenticated;
