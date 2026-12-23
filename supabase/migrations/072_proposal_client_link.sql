-- 072: el cliente ve la propuesta y elige él.
--
-- Quien administra comparte UNA versión con un enlace secreto. El cliente, sin
-- cuenta, marca y comenta; su respuesta se guarda aparte y no llega a Claude
-- hasta que alguien la pasa a la suya desde el panel (admin_proposal_answer).
--
-- Quien tiene el enlace solo puede leer esa versión, sin lo interno (dudas,
-- avisos, fuentes, versión anterior), y escribir su propia respuesta. El
-- conector (token OAuth) no puede compartir ni leer lo que ha contestado.

create table if not exists public.trip_proposal_links (
  request_id  uuid primary key references public.trip_requests(id) on delete cascade,
  proposal_id uuid not null references public.trip_proposals(id) on delete cascade,
  token       text not null unique check (char_length(token) = 64),
  owner_id    uuid references auth.users(id) on delete set null,   -- de quién son las fotos copiadas
  marcas      jsonb not null default '{}'::jsonb
              check (jsonb_typeof(marcas) = 'object' and pg_column_size(marcas) < 100000),
  caduca_at   timestamptz not null,
  vista_at    timestamptz,
  enviada_at  timestamptz,              -- null = sin responder, o cambiando la respuesta
  avisada_at  timestamptz,
  pasada_at   timestamptz,              -- quien administra ya la ha pasado a la suya
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists trip_proposal_links_proposal_idx on public.trip_proposal_links (proposal_id);

alter table public.trip_proposal_links enable row level security;
revoke all on public.trip_proposal_links from anon, authenticated;

create or replace function public.proposal_link_guard()
returns void language plpgsql security definer stable set search_path = public as $$
begin
  perform public.admin_guard();
  if (auth.jwt() ->> 'client_id') is not null then
    raise exception 'Esto solo se hace desde el panel' using errcode = '42501';
  end if;
end;
$$;
revoke all on function public.proposal_link_guard() from public, anon, authenticated;

-- ------------------------------------------------------------
-- Panel
-- ------------------------------------------------------------
create or replace function public.admin_proposal_link(p_request uuid)
returns table (
  proposal_id uuid, token text, marcas jsonb, caduca_at timestamptz, vista_at timestamptz,
  enviada_at timestamptz, pasada_at timestamptz, updated_at timestamptz
)
language plpgsql security definer stable set search_path = public as $$
begin
  perform public.proposal_link_guard();
  return query
  select l.proposal_id, l.token, l.marcas, l.caduca_at, l.vista_at, l.enviada_at, l.pasada_at, l.updated_at
    from public.trip_proposal_links l where l.request_id = p_request;
end;
$$;

-- Comparte la última versión. El enlace es el mismo de una versión a otra; si se
-- había dejado de compartir o ha caducado, es uno nuevo y el viejo no revive.
create or replace function public.admin_proposal_share(p_request uuid, p_proposal uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_nuevo text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform public.proposal_link_guard();
  perform 1 from public.trip_requests r where r.id = p_request and r.status in ('aceptada', 'en_revision') for update;
  if not found then raise exception 'Esta solicitud ya no admite cambios'; end if;
  if not exists (
    select 1 from public.trip_proposals p
     where p.id = p_proposal and p.request_id = p_request and p.lista_at is not null
       and p.version = (select max(x.version) from public.trip_proposals x where x.request_id = p_request)
  ) then raise exception 'Hay una propuesta más nueva o todavía no está terminada. Recarga la página'; end if;

  insert into public.trip_proposal_links as l (request_id, proposal_id, token, owner_id, caduca_at)
  values (p_request, p_proposal, v_nuevo, auth.uid(), now() + interval '60 days')
  on conflict (request_id) do update set
    token = case when l.caduca_at <= now() then excluded.token else l.token end,
    owner_id = excluded.owner_id, caduca_at = excluded.caduca_at, updated_at = now(),
    marcas     = case when l.proposal_id = excluded.proposal_id then l.marcas else '{}'::jsonb end,
    vista_at   = case when l.proposal_id = excluded.proposal_id then l.vista_at end,
    enviada_at = case when l.proposal_id = excluded.proposal_id then l.enviada_at end,
    avisada_at = case when l.proposal_id = excluded.proposal_id then l.avisada_at end,
    pasada_at  = case when l.proposal_id = excluded.proposal_id then l.pasada_at end,
    proposal_id = excluded.proposal_id;
end;
$$;

-- Lo que haya respondido se queda.
create or replace function public.admin_proposal_unshare(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.proposal_link_guard();
  update public.trip_proposal_links set caduca_at = now(), updated_at = now() where request_id = p_request;
end;
$$;

create or replace function public.admin_proposal_taken(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.proposal_link_guard();
  update public.trip_proposal_links set pasada_at = now() where request_id = p_request and enviada_at is not null;
end;
$$;

-- ------------------------------------------------------------
-- Cliente: solo con el enlace
-- ------------------------------------------------------------
-- Ya no se puede contestar si hay otra versión en marcha, si quien administra ya
-- le ha respondido a Claude o si el viaje está entregado.
create or replace function public.proposal_link_closed(p_proposal uuid)
returns boolean language sql security definer stable set search_path = public as $$
  select p.accion is not null or r.status not in ('aceptada', 'en_revision')
      or exists (select 1 from public.trip_proposals x where x.request_id = p.request_id and x.version > p.version)
    from public.trip_proposals p join public.trip_requests r on r.id = p.request_id
   where p.id = p_proposal;
$$;
revoke all on function public.proposal_link_closed(uuid) from public, anon, authenticated;

create or replace function public.client_proposal(p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  l public.trip_proposal_links;
  v jsonb;
begin
  -- Quien lo comparte puede mirarlo sin que conste como abierto.
  update public.trip_proposal_links set vista_at = case when owner_id = auth.uid() then vista_at else coalesce(vista_at, now()) end
   where token = p_token and caduca_at > now() returning * into l;
  if l.request_id is null then return null; end if;
  select jsonb_build_object(
      'id', p.id,
      'content', p.content - array['dudas', 'avisos', 'motivo_avisos', 'fuentes', 'previa'],
      'destino', case when r.answers ->> 'destinoModo' = 'sorpresa' then '' else coalesce(r.answers ->> 'destino', '') end,
      'guardada_at', p.lista_at, 'marcas', l.marcas, 'enviada_at', l.enviada_at,
      'fotos_de', l.owner_id, 'mia', coalesce(l.owner_id = auth.uid(), false), 'cerrada', public.proposal_link_closed(p.id))
    into v
    from public.trip_proposals p join public.trip_requests r on r.id = p.request_id
   where p.id = l.proposal_id;
  return v;
end;
$$;

-- De las fotos que pide, cuáles están ya copiadas. Así una página pública no gasta Google.
create or replace function public.client_proposal_photos(p_token text, p_claves text[])
returns text[] language sql security definer stable set search_path = public as $$
  select coalesce(array_agg(c.clave), '{}')
    from public.trip_proposal_links l
    cross join lateral (select distinct unnest(p_claves[1:400]) as clave) c
   where l.token = p_token and l.caduca_at > now() and l.owner_id is not null
     and exists (select 1 from storage.objects o
                  where o.bucket_id = 'attachments' and o.name = l.owner_id::text || '/propuestas/' || c.clave);
$$;

-- Guarda lo que marca. Tocar algo después de enviar deja la respuesta sin enviar.
create or replace function public.client_proposal_answer(p_token text, p_proposal uuid, p_marcas jsonb, p_enviar boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare
  l public.trip_proposal_links;
begin
  select * into l from public.trip_proposal_links where token = p_token and caduca_at > now() for update;
  if l.request_id is null then raise exception 'Este enlace ya no funciona'; end if;
  if l.proposal_id <> p_proposal then raise exception 'Hay una propuesta más nueva. Recarga la página'; end if;
  if l.owner_id = auth.uid() then raise exception 'Este enlace es para el cliente: elige tú desde el panel'; end if;
  if public.proposal_link_closed(l.proposal_id) then raise exception 'Esta propuesta ya está cerrada'; end if;
  update public.trip_proposal_links set
    marcas = p_marcas, enviada_at = case when p_enviar then now() end, pasada_at = null, updated_at = now()
  where request_id = l.request_id;
end;
$$;

-- Para el correo de aviso: como mucho uno cada diez minutos por solicitud.
create or replace function public.client_proposal_notice(p_token text)
returns table (request_id uuid, nombre text, titulo text)
language plpgsql security definer set search_path = public as $$
begin
  return query
  with l as (
    update public.trip_proposal_links x set avisada_at = now()
     where x.token = p_token and x.caduca_at > now() and x.enviada_at is not null
       and (x.avisada_at is null or (x.avisada_at < x.enviada_at and x.avisada_at < now() - interval '10 minutes'))
    returning x.request_id, x.proposal_id
  )
  select l.request_id, r.nombre, p.content ->> 'titulo'
    from l join public.trip_requests r on r.id = l.request_id join public.trip_proposals p on p.id = l.proposal_id;
end;
$$;

revoke all on function public.admin_proposal_link(uuid), public.admin_proposal_share(uuid, uuid), public.admin_proposal_unshare(uuid), public.admin_proposal_taken(uuid) from public, anon;
grant execute on function public.admin_proposal_link(uuid), public.admin_proposal_share(uuid, uuid), public.admin_proposal_unshare(uuid), public.admin_proposal_taken(uuid) to authenticated;
revoke all on function public.client_proposal(text), public.client_proposal_photos(text, text[]), public.client_proposal_answer(text, uuid, jsonb, boolean) from public;
grant execute on function public.client_proposal(text), public.client_proposal_photos(text, text[]), public.client_proposal_answer(text, uuid, jsonb, boolean) to anon, authenticated;
revoke all on function public.client_proposal_notice(text) from public, anon, authenticated;
grant execute on function public.client_proposal_notice(text) to service_role;
