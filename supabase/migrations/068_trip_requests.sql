-- 068: solicitudes de viaje a medida.
--
-- Las escribe cualquiera desde /solicitar (sin cuenta) y las lee solo quien
-- administra. La tabla tiene RLS SIN políticas, como app_admins: por la API no
-- se lee ni se escribe. Se entra por dos puertas:
--   · trip_request_create: solo service_role (Edge Function trip-request).
--   · admin_request*: solo administración, con admin_guard().
--
-- Una solicitud no genera nada por sí sola. Hay que aceptarla, y eso solo se
-- puede hacer desde el panel: un token OAuth (claim `client_id`, el conector de
-- Claude; ver 066) ni la acepta ni la ve hasta que está aceptada.

create table if not exists public.trip_requests (
  id           uuid primary key,          -- lo pone el navegador: reintentar no duplica
  nombre       text not null check (char_length(nombre) between 1 and 120),
  correo       text not null check (char_length(correo) <= 200),
  telefono     text check (char_length(telefono) <= 40),
  answers      jsonb not null check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) < 65536),
  status       text not null default 'nueva'
               check (status in ('nueva', 'aceptada', 'en_revision', 'entregada', 'descartada')),
  accepted_at  timestamptz,
  trip_id      uuid references public.trips(id) on delete set null,
  notas        text check (char_length(notas) <= 5000),
  privacidad_at timestamptz not null default now(),
  salud_at     timestamptz,               -- permiso aparte: alergias y movilidad son datos de salud
  avisada_at   timestamptz,               -- null = el correo de aviso no llegó a salir
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists trip_requests_created_idx on public.trip_requests (created_at desc);
create index if not exists trip_requests_correo_idx on public.trip_requests (lower(correo), created_at);
create index if not exists trip_requests_trip_idx on public.trip_requests (trip_id) where trip_id is not null;

alter table public.trip_requests enable row level security;
revoke all on public.trip_requests from anon, authenticated;

-- ------------------------------------------------------------
-- Alta (solo la Edge Function)
-- ------------------------------------------------------------
-- Los topes se miran aquí y no en la función para que dos envíos a la vez no
-- se cuelen: el candado los pone en fila.
create or replace function public.trip_request_create(
  p_id uuid, p_nombre text, p_correo text, p_telefono text, p_answers jsonb, p_salud boolean
)
returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('trip_request_create'));

  if exists (select 1 from public.trip_requests where id = p_id) then
    return 'repetida';
  end if;
  if (select count(*) from public.trip_requests
       where lower(correo) = lower(p_correo) and created_at > now() - interval '24 hours') >= 3 then
    return 'tope_correo';
  end if;
  if (select count(*) from public.trip_requests where created_at > now() - interval '24 hours') >= 40 then
    return 'tope_dia';
  end if;

  insert into public.trip_requests (id, nombre, correo, telefono, answers, salud_at)
  values (p_id, p_nombre, p_correo, nullif(p_telefono, ''), p_answers, case when p_salud then now() end);
  return 'creada';
end;
$$;

revoke all on function public.trip_request_create(uuid, text, text, text, jsonb, boolean)
  from public, anon, authenticated;
grant execute on function public.trip_request_create(uuid, text, text, text, jsonb, boolean) to service_role;

create or replace function public.trip_request_notified(p_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.trip_requests set avisada_at = now() where id = p_id;
$$;

revoke all on function public.trip_request_notified(uuid) from public, anon, authenticated;
grant execute on function public.trip_request_notified(uuid) to service_role;

-- ------------------------------------------------------------
-- Lectura (administración)
-- ------------------------------------------------------------
create or replace function public.admin_requests(
  p_status text default null, p_limit int default 50, p_offset int default 0
)
returns table (
  id uuid, nombre text, correo text, answers jsonb, status text,
  trip_id uuid, created_at timestamptz, total_count bigint
)
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_oauth boolean := (auth.jwt() ->> 'client_id') is not null;
begin
  perform public.admin_guard();

  return query
  select r.id, r.nombre, case when v_oauth then null else r.correo end,
         r.answers, r.status, r.trip_id, r.created_at, count(*) over ()
    from public.trip_requests r
   where (p_status is null or r.status = p_status)
     and (not v_oauth or r.status in ('aceptada', 'en_revision', 'entregada'))
   order by (r.status = 'nueva') desc, r.created_at desc, r.id
   limit least(greatest(coalesce(p_limit, 50), 1), 200)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

revoke all on function public.admin_requests(text, int, int) from public, anon;
grant execute on function public.admin_requests(text, int, int) to authenticated;

create or replace function public.admin_request(p_id uuid)
returns table (
  id uuid, nombre text, correo text, telefono text, answers jsonb, status text,
  accepted_at timestamptz, trip_id uuid, trip_name text, notas text,
  salud_at timestamptz, avisada_at timestamptz, created_at timestamptz, updated_at timestamptz
)
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_oauth boolean := (auth.jwt() ->> 'client_id') is not null;
begin
  perform public.admin_guard();

  return query
  select r.id, r.nombre,
         case when v_oauth then null else r.correo end,
         case when v_oauth then null else r.telefono end,
         r.answers, r.status, r.accepted_at, r.trip_id, t.name,
         case when v_oauth then null else r.notas end,
         r.salud_at, r.avisada_at, r.created_at, r.updated_at
    from public.trip_requests r
    left join public.trips t on t.id = r.trip_id
   where r.id = p_id
     and (not v_oauth or r.status in ('aceptada', 'en_revision', 'entregada'));
end;
$$;

revoke all on function public.admin_request(uuid) from public, anon;
grant execute on function public.admin_request(uuid) to authenticated;

-- ------------------------------------------------------------
-- Cambios (administración). null = no tocar ese campo.
-- ------------------------------------------------------------
create or replace function public.admin_request_update(
  p_id uuid, p_status text default null, p_notas text default null, p_trip uuid default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_oauth boolean := (auth.jwt() ->> 'client_id') is not null;
  v public.trip_requests;
begin
  perform public.admin_guard();

  select * into v from public.trip_requests where id = p_id for update;
  if v.id is null or (v_oauth and v.status not in ('aceptada', 'en_revision', 'entregada')) then
    raise exception 'Solicitud no encontrada';
  end if;

  if v_oauth and (p_notas is not null or (p_status is not null and p_status <> 'en_revision')
                  or v.status = 'entregada') then
    raise exception 'Ese cambio solo se puede hacer desde el panel' using errcode = '42501';
  end if;

  if (p_status in ('en_revision', 'entregada') or p_trip is not null)
     and v.status in ('nueva', 'descartada') then
    raise exception 'Primero hay que aceptar la solicitud';
  end if;

  if p_trip is not null and not exists (
    select 1 from public.trips t where t.id = p_trip and t.user_id = auth.uid()
  ) then
    raise exception 'Ese viaje no está en tu cuenta';
  end if;

  update public.trip_requests set
    status      = coalesce(p_status, status),
    accepted_at = case when p_status = 'aceptada' then coalesce(accepted_at, now()) else accepted_at end,
    notas       = case when p_notas is null then notas else nullif(btrim(p_notas), '') end,
    trip_id     = coalesce(p_trip, trip_id),
    updated_at  = now()
  where id = p_id;

  -- Sin nombre ni correo: este registro no caduca y la solicitud sí.
  if p_status is not null and p_status <> v.status then
    perform public.admin_audit('request.' || p_status, null, coalesce(p_trip, v.trip_id),
                               jsonb_build_object('solicitud', p_id, 'antes', v.status));
  end if;
end;
$$;

revoke all on function public.admin_request_update(uuid, text, text, uuid) from public, anon;
grant execute on function public.admin_request_update(uuid, text, text, uuid) to authenticated;

-- Borra la solicitud y sus datos de contacto. El viaje, si lo hay, se queda.
create or replace function public.admin_request_delete(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.admin_guard();
  if (auth.jwt() ->> 'client_id') is not null then
    raise exception 'Las solicitudes solo se borran desde el panel' using errcode = '42501';
  end if;
  delete from public.trip_requests where id = p_id;
  if not found then raise exception 'Solicitud no encontrada'; end if;
  perform public.admin_audit('request.delete', null, null, jsonb_build_object('solicitud', p_id));
end;
$$;

revoke all on function public.admin_request_delete(uuid) from public, anon;
grant execute on function public.admin_request_delete(uuid) to authenticated;

-- ------------------------------------------------------------
-- Retención: 12 meses desde el último cambio. Es lo que dice la página de
-- privacidad: si se cambia aquí, hay que cambiarlo allí.
-- ------------------------------------------------------------
select cron.schedule(
  'wl-poda-solicitudes',
  '29 4 * * *',
  $job$ delete from public.trip_requests where updated_at < now() - interval '12 months' $job$
);
