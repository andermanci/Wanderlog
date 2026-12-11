-- 066: una aplicación conectada por OAuth (el conector de Claude) no puede
-- borrar viajes.
--
-- El conector (supabase/functions/mcp) no tiene ninguna herramienta para borrar
-- viajes, pero eso solo protege mientras el token se use a través de él. El
-- token es un JWT del usuario como cualquier otro: con él en la mano se podría
-- llamar directamente a PostgREST y borrar. Esta política cierra ese hueco en
-- la base de datos, que es donde no se puede esquivar.
--
-- Cómo distingue: los tokens que emite el servidor OAuth de Supabase Auth
-- llevan el claim `client_id` (el de la aplicación que los pidió). Los de una
-- sesión normal de la app no lo llevan.
--
-- RESTRICTIVE: se combina con AND con la política que ya había
-- (trips_delete_own), así que no abre nada; solo puede cerrar.

drop policy if exists "trips_delete_not_oauth_client" on public.trips;
create policy "trips_delete_not_oauth_client" on public.trips
  as restrictive
  for delete
  to authenticated
  using ((auth.jwt() ->> 'client_id') is null);
