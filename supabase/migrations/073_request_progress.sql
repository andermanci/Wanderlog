-- 073: lo que va haciendo Claude mientras prepara una solicitud.
--
-- El conector apunta cada avance y el panel lo enseña en directo. Es un diario
-- para mirar: nada depende de él, y si falla no se para el trabajo.
--
-- Mismas reglas que trip_requests (068): RLS SIN políticas y solo RPC con
-- admin_guard(). Se va con la solicitud.

create table if not exists public.trip_request_progress (
  id          bigint generated always as identity primary key,
  request_id  uuid not null references public.trip_requests(id) on delete cascade,
  fase        text not null check (fase ~ '^[a-z]{3,20}$'),
  texto       text not null check (char_length(texto) between 1 and 400),
  queda       text check (char_length(queda) <= 400),
  enlace      text check (enlace ~ '^https?://' and char_length(enlace) <= 1000),
  place_id    text check (char_length(place_id) <= 300),
  created_at  timestamptz not null default now()
);
create index if not exists trip_request_progress_request_idx on public.trip_request_progress (request_id, id desc);

alter table public.trip_request_progress enable row level security;
revoke all on public.trip_request_progress from anon, authenticated;

create or replace function public.admin_request_log(
  p_request uuid, p_fase text, p_texto text, p_queda text default null, p_enlace text default null, p_place text default null
)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.admin_guard();
  if not exists (select 1 from public.trip_requests r where r.id = p_request and r.status in ('aceptada', 'en_revision')) then
    raise exception 'Solicitud no encontrada';
  end if;
  insert into public.trip_request_progress (request_id, fase, texto, queda, enlace, place_id)
  values (p_request, p_fase, p_texto, p_queda, p_enlace, p_place);
  -- Con los últimos 400 sobra: que un bucle no llene la tabla.
  delete from public.trip_request_progress x
   where x.request_id = p_request
     and x.id <= (select y.id from public.trip_request_progress y where y.request_id = p_request order by y.id desc offset 400 limit 1);
end;
$$;

create or replace function public.admin_request_progress(p_request uuid)
returns table (id bigint, fase text, texto text, queda text, enlace text, place_id text, created_at timestamptz)
language plpgsql security definer stable set search_path = public as $$
begin
  perform public.admin_guard();
  return query
  select x.id, x.fase, x.texto, x.queda, x.enlace, x.place_id, x.created_at
    from public.trip_request_progress x where x.request_id = p_request order by x.id;
end;
$$;

revoke all on function public.admin_request_log(uuid, text, text, text, text, text), public.admin_request_progress(uuid) from public, anon;
grant execute on function public.admin_request_log(uuid, text, text, text, text, text), public.admin_request_progress(uuid) to authenticated;
