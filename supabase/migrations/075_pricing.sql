-- 075: la tarifa se cambia desde el panel.
--
-- Una sola fila. La lee cualquiera (sale en la portada) con tarifa_actual() y
-- la cambia solo administración, nunca el conector.
--
-- Cada solicitud guarda la tarifa del día en que llegó: cambiarla después no
-- altera lo que ese cliente vio al pedirlo.

create table if not exists public.pricing (
  id            boolean primary key default true check (id),
  por_dia       integer not null check (por_dia between 1 and 1000),
  minimo        integer not null check (minimo between 0 and 10000),
  personas      integer not null check (personas between 1 and 20),
  persona_extra integer not null check (persona_extra between 0 and 1000),
  updated_at    timestamptz not null default now()
);
alter table public.pricing enable row level security;
revoke all on public.pricing from anon, authenticated;
insert into public.pricing (por_dia, minimo, personas, persona_extra) values (35, 150, 4, 5)
on conflict (id) do nothing;

create or replace function public.tarifa_actual()
returns jsonb
language sql
security definer
stable
set search_path = public
as $$
  select jsonb_build_object('porDia', por_dia, 'minimo', minimo, 'personas', personas, 'personaExtra', persona_extra)
    from public.pricing;
$$;
revoke all on function public.tarifa_actual() from public;
grant execute on function public.tarifa_actual() to anon, authenticated, service_role;

create or replace function public.admin_pricing_update(
  p_por_dia int, p_minimo int, p_personas int, p_persona_extra int
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_antes jsonb := public.tarifa_actual();
begin
  perform public.admin_guard();
  if (auth.jwt() ->> 'client_id') is not null then
    raise exception 'La tarifa solo se cambia desde el panel' using errcode = '42501';
  end if;
  update public.pricing set
    por_dia = p_por_dia, minimo = p_minimo, personas = p_personas, persona_extra = p_persona_extra, updated_at = now()
  where id;
  if public.tarifa_actual() is distinct from v_antes then
    perform public.admin_audit('pricing.update', null, null, jsonb_build_object('antes', v_antes, 'ahora', public.tarifa_actual()));
  end if;
end;
$$;
revoke all on function public.admin_pricing_update(int, int, int, int) from public, anon;
grant execute on function public.admin_pricing_update(int, int, int, int) to authenticated;

-- Con valor por defecto, trip_request_create no cambia y las solicitudes que ya
-- hay se quedan con la tarifa de hoy.
alter table public.trip_requests
  add column if not exists tarifa jsonb not null default public.tarifa_actual();

-- Las dos lecturas del panel, ahora también con la tarifa.
drop function if exists public.admin_requests(text, int, int);
create function public.admin_requests(
  p_status text default null, p_limit int default 50, p_offset int default 0
)
returns table (
  id uuid, nombre text, correo text, answers jsonb, status text,
  trip_id uuid, created_at timestamptz, total_count bigint,
  precio integer, acepto_at timestamptz, pago1_at timestamptz, pago2_at timestamptz, tarifa jsonb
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
         r.answers, r.status, r.trip_id, r.created_at, count(*) over (),
         r.precio,
         case when v_oauth then null else r.acepto_at end,
         case when v_oauth then null else r.pago1_at end,
         case when v_oauth then null else r.pago2_at end,
         r.tarifa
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

drop function if exists public.admin_request(uuid);
create function public.admin_request(p_id uuid)
returns table (
  id uuid, nombre text, correo text, telefono text, answers jsonb, status text,
  accepted_at timestamptz, trip_id uuid, trip_name text, notas text,
  salud_at timestamptz, avisada_at timestamptz, created_at timestamptz, updated_at timestamptz,
  precio integer, acepto_at timestamptz, pago1_at timestamptz, pago2_at timestamptz, tarifa jsonb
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
         r.salud_at, r.avisada_at, r.created_at, r.updated_at,
         r.precio,
         case when v_oauth then null else r.acepto_at end,
         case when v_oauth then null else r.pago1_at end,
         case when v_oauth then null else r.pago2_at end,
         r.tarifa
    from public.trip_requests r
    left join public.trips t on t.id = r.trip_id
   where r.id = p_id
     and (not v_oauth or r.status in ('aceptada', 'en_revision', 'entregada'));
end;
$$;

revoke all on function public.admin_request(uuid) from public, anon;
grant execute on function public.admin_request(uuid) to authenticated;
