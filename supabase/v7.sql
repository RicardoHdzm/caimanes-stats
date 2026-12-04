-- v7: los admins pueden editar el perfil de cualquier jugador desde el sitio
-- (#/editar-perfil/<id>): número, canción, cumpleaños y foto.
--
-- Los datos (players / fc_players) ya los podía escribir un admin (v2.sql).
-- Lo que faltaba es la foto: subirla a la carpeta de OTRO jugador en Storage.
--
-- Correr una vez en el SQL Editor de Supabase. Se puede volver a correr.

drop policy if exists "avatars_insert_admin" on storage.objects;
create policy "avatars_insert_admin" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and public.is_admin());

drop policy if exists "avatars_update_admin" on storage.objects;
create policy "avatars_update_admin" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and public.is_admin());
