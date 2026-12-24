-- 076: si el cliente pidió empezar sin esperar a los 14 días de desistimiento.
--
-- null o false = no consta que lo pidiera, y conviene esperar. Solo es un
-- apunte: la prueba es su respuesta por escrito. Como los pagos, el conector
-- (token OAuth) ni lo ve ni lo cambia.

alter table public.trip_requests add column if not exists pidio_ya boolean;

-- Un parámetro más: si quedara la versión anterior, la llamada sería ambigua.
drop function if exists public.admin_request_deal(uuid, int, text, boolean);
create or replace function public.admin_request_deal(
  p_id uuid, p_precio int default null, p_hito text default null, p_hecho boolean default true,
  p_ya boolean default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.trip_requests;
begin
  perform public.admin_guard();
  if (auth.jwt() ->> 'client_id') is not null then
    raise exception 'El precio y los pagos solo se apuntan desde el panel' using errcode = '42501';
  end if;
  if p_hito is not null and p_hito not in ('acepto', 'pago1', 'pago2') then
    raise exception 'Ese paso no existe';
  end if;

  select * into v from public.trip_requests where id = p_id for update;
  if v.id is null then raise exception 'Solicitud no encontrada'; end if;
  if v.status not in ('aceptada', 'en_revision', 'entregada') then
    raise exception 'Primero hay que aceptar la solicitud';
  end if;

  if p_precio is not null and p_precio is distinct from v.precio then
    if p_precio not between 0 and 20000 then raise exception 'Ese precio no vale'; end if;
    if v.pago1_at is not null then
      raise exception 'Ya ha pagado la primera mitad. Para cambiar el precio, deshaz antes ese pago.';
    end if;
    v.precio := p_precio;
  end if;

  if p_hito is not null and p_hecho then
    if v.precio is null then raise exception 'Falta el precio acordado'; end if;
    if p_hito <> 'acepto' and v.precio = 0 then raise exception 'No hay nada que cobrar'; end if;
    if p_hito = 'pago1' and v.acepto_at is null then raise exception 'Apunta antes que ha dicho que sí'; end if;
    if p_hito = 'pago2' and v.pago1_at is null then raise exception 'Apunta antes la primera mitad'; end if;
  elsif p_hito is not null then
    if (p_hito = 'acepto' and v.pago1_at is not null) or (p_hito = 'pago1' and v.pago2_at is not null) then
      raise exception 'Deshaz antes el paso siguiente';
    end if;
  end if;

  -- Va con el sí, o después si lo pide más tarde. Si se deshace el sí, se borra.
  if p_hito = 'acepto' and not p_hecho then
    v.pidio_ya := null;
  elsif p_ya is not null then
    if v.acepto_at is null and p_hito is distinct from 'acepto' then
      raise exception 'Apunta antes que ha dicho que sí';
    end if;
    v.pidio_ya := p_ya;
  end if;

  update public.trip_requests set
    pidio_ya  = v.pidio_ya,
    precio    = v.precio,
    acepto_at = case when p_hito = 'acepto' then case when p_hecho then coalesce(acepto_at, now()) end else acepto_at end,
    pago1_at  = case when p_hito = 'pago1'  then case when p_hecho then coalesce(pago1_at, now()) end else pago1_at end,
    pago2_at  = case when p_hito = 'pago2'  then case when p_hecho then coalesce(pago2_at, now()) end else pago2_at end,
    updated_at = now()
  where id = p_id;

  if p_hito is not null then
    perform public.admin_audit('request.' || p_hito, null, v.trip_id,
                               jsonb_build_object('solicitud', p_id, 'precio', v.precio, 'hecho', p_hecho, 'ya', v.pidio_ya));
  elsif p_ya is not null then
    perform public.admin_audit('request.ya', null, v.trip_id, jsonb_build_object('solicitud', p_id, 'ya', p_ya));
  end if;
end;
$$;

revoke all on function public.admin_request_deal(uuid, int, text, boolean, boolean) from public, anon;
grant execute on function public.admin_request_deal(uuid, int, text, boolean, boolean) to authenticated;

-- Las dos lecturas del panel, ahora también con pidio_ya.
drop function if exists public.admin_requests(text, int, int);
create function public.admin_requests(
  p_status text default null, p_limit int default 50, p_offset int default 0
)
returns table (
  id uuid, nombre text, correo text, answers jsonb, status text,
  trip_id uuid, created_at timestamptz, total_count bigint,
  precio integer, acepto_at timestamptz, pago1_at timestamptz, pago2_at timestamptz, tarifa jsonb, pidio_ya boolean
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
         r.tarifa,
         case when v_oauth then null else r.pidio_ya end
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
  precio integer, acepto_at timestamptz, pago1_at timestamptz, pago2_at timestamptz, tarifa jsonb, pidio_ya boolean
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
         r.tarifa,
         case when v_oauth then null else r.pidio_ya end
    from public.trip_requests r
    left join public.trips t on t.id = r.trip_id
   where r.id = p_id
     and (not v_oauth or r.status in ('aceptada', 'en_revision', 'entregada'));
end;
$$;

revoke all on function public.admin_request(uuid) from public, anon;
grant execute on function public.admin_request(uuid) to authenticated;
