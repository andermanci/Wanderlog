-- 069: lo que queda por reservar en un viaje.
--
-- En los viajes a medida se entrega el plan con los enlaces ya hechos y es el
-- cliente quien abre cada uno, paga y reserva. Hasta ahora eso era una guía en
-- texto con casillas que no se podían marcar. Aquí cada reserva es una fila.
--
-- No es `documents`: aquello guarda lo YA reservado (localizador, billete) y
-- esto es la lista de tareas de antes.
--
-- El cliente entra con permiso de «ver» y tiene que poder marcar lo que ya ha
-- reservado: como en 046, esa es la única excepción y va por RPC.
-- No se copia en duplicate_trip: precios y enlaces llevan fecha.

create table if not exists public.trip_bookings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  activity_id uuid references public.activities(id) on delete set null,
  kind text not null default 'other'
    check (kind in ('flight', 'hotel', 'transport', 'activity', 'restaurant', 'other')),
  title text not null check (length(title) between 1 and 200),
  -- Para quién, qué habitación, qué tarifa, qué elegir al abrir el enlace…
  details text,
  provider text,
  link text check (link is null or link ~* '^https?://'),
  date_start date,
  date_end date,
  -- Precio TOTAL del grupo. Sin precio = no hay pago previo o no se sabe.
  price numeric(12, 2) check (price is null or price >= 0),
  currency text not null default 'EUR',
  price_seen_on date,
  book_by date,
  order_index integer not null default 0,
  booked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_trip_bookings_trip on public.trip_bookings(trip_id);
create index if not exists idx_trip_bookings_activity on public.trip_bookings(activity_id);

alter table public.trip_bookings enable row level security;

drop policy if exists "trip_bookings_select" on public.trip_bookings;
drop policy if exists "trip_bookings_insert" on public.trip_bookings;
drop policy if exists "trip_bookings_update" on public.trip_bookings;
drop policy if exists "trip_bookings_delete" on public.trip_bookings;

create policy "trip_bookings_select" on public.trip_bookings
  for select using (public.has_trip_access(trip_id));
create policy "trip_bookings_insert" on public.trip_bookings
  for insert with check (public.can_edit_trip(trip_id));
create policy "trip_bookings_update" on public.trip_bookings
  for update using (public.can_edit_trip(trip_id)) with check (public.can_edit_trip(trip_id));
create policy "trip_bookings_delete" on public.trip_bookings
  for delete using (public.can_edit_trip(trip_id));

create or replace function public.set_booking_done(p_booking_id uuid, p_done boolean)
returns public.trip_bookings
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.trip_bookings;
begin
  select * into v_row from public.trip_bookings where id = p_booking_id;
  if v_row.id is null or not public.has_trip_access(v_row.trip_id) then
    raise exception 'Reserva no encontrada' using errcode = 'P0002';
  end if;

  -- Marcar dos veces conserva la primera fecha.
  update public.trip_bookings
  set booked_at = case when p_done then coalesce(booked_at, now()) end
  where id = p_booking_id
  returning * into v_row;
  return v_row;
end;
$$;

revoke execute on function public.set_booking_done(uuid, boolean) from public, anon;
grant execute on function public.set_booking_done(uuid, boolean) to authenticated;
