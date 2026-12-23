-- 070: quien solo ve el viaje puede guardar sus billetes en la cartera.
--
-- En los viajes a medida el cliente entra con permiso de «ver»: reserva él
-- mismo desde los enlaces (069) y necesita dejar la confirmación junto al plan.
--
-- Son políticas AÑADIDAS a las de 035 (que siguen exigiendo can_edit_trip), así
-- que a quien ya podía editar no le cambia nada. Con permiso de ver:
--   · solo billetes y reservas: ni documentos personales ni seguros;
--   · solo cambia o borra lo que ha guardado él;
--   · nada enlazado al plan (activity_id). Al borrar un documento la app borra
--     también su actividad: si pudiera enlazarla a mano, conseguiría que el
--     dueño borrase una actividad cualquiera. Lo que el dueño ya ha puesto en
--     el plan lo gestiona el dueño;
--   · los archivos, de su propia carpeta de este viaje, y enlaces http(s).

-- Lo que ya existe se queda en null: la migración no corre como ningún usuario.
alter table public.documents
  add column if not exists created_by uuid default auth.uid() references auth.users(id) on delete set null;

create index if not exists idx_documents_created_by on public.documents(created_by);

create or replace function public.is_own_ticket(d public.documents)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select coalesce(
    auth.uid() is not null
    and d.created_by = auth.uid()
    and d.category in ('flight', 'train', 'bus', 'hotel', 'car_rental', 'transfer', 'tour', 'ticket', 'other')
    and d.activity_id is null
    and d.traveler_id is null
    and (d.link is null or d.link ~* '^https?://')
    and (d.file_url is null or starts_with(d.file_url, auth.uid()::text || '/' || d.trip_id::text || '/'))
    and (d.back_url is null or starts_with(d.back_url, auth.uid()::text || '/' || d.trip_id::text || '/'))
    and public.has_trip_access(d.trip_id),
  false)
$$;

drop policy if exists "documents_insert_own_ticket" on public.documents;
drop policy if exists "documents_update_own_ticket" on public.documents;
drop policy if exists "documents_delete_own_ticket" on public.documents;

create policy "documents_insert_own_ticket" on public.documents
  for insert to authenticated with check (public.is_own_ticket(documents));
create policy "documents_update_own_ticket" on public.documents
  for update to authenticated using (public.is_own_ticket(documents)) with check (public.is_own_ticket(documents));
create policy "documents_delete_own_ticket" on public.documents
  for delete to authenticated using (public.is_own_ticket(documents));
