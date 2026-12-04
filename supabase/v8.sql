-- v8: un admin puede eliminar cuentas desde admin.html → Cuentas.
--
-- Borra el usuario de Supabase Auth (ya no puede iniciar sesión con ese
-- correo, y el correo queda libre para registrarse otra vez). Su fila de
-- accounts se borra sola (on delete cascade). El jugador NO se borra: sus
-- stats, foto, número y canción se quedan; solo deja de estar ligado.
--
-- Correr una vez en el SQL Editor de Supabase. Se puede volver a correr.

create or replace function public.admin_delete_account(uid uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un admin puede eliminar cuentas';
  end if;
  if uid = auth.uid() then
    raise exception 'No puedes eliminar tu propia cuenta';
  end if;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.admin_delete_account(uuid) from public, anon;
grant execute on function public.admin_delete_account(uuid) to authenticated;
