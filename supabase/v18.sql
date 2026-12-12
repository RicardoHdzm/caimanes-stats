-- v18: último inicio de sesión de cada cuenta en admin.html → Cuentas.
--
-- La fecha vive en auth.users (last_sign_in_at), que el sitio no puede leer
-- directo; esta función se la da SOLO a los admins (los mismos que ya ven la
-- lista de cuentas). Nada más regresa la fecha, ningún otro dato de Auth.
--
-- Correr una vez en el SQL Editor de Supabase. Se puede volver a correr.

create or replace function public.admin_last_sign_ins()
returns table (user_id uuid, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Solo un admin puede ver los inicios de sesión';
  end if;
  return query select u.id, u.last_sign_in_at from auth.users u;
end;
$$;
revoke all on function public.admin_last_sign_ins() from public, anon;
grant execute on function public.admin_last_sign_ins() to authenticated;
