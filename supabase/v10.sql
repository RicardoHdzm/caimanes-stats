-- v10: "admin master" — el único que puede hacer admins o quitarle el rol a
-- alguien (accounts.is_master). Así un admin común no puede quitarle el
-- admin a otro.
--
--   · El master siempre es admin de los dos deportes; nadie se lo puede
--     quitar desde el sitio, ni él mismo.
--   · Quién es master solo se cambia aquí, en el SQL Editor.
--   · Eliminar cuentas: los admins de los dos deportes pueden eliminar
--     cuentas de jugadores; la de un admin, solo el master; la del master,
--     nadie.
--
-- Correr una vez en el SQL Editor de Supabase (después de v9.sql). Se puede
-- volver a correr.

alter table public.accounts add column if not exists is_master boolean not null default false;

update public.accounts
set is_master = true, is_admin = true, admin_sport = null
where lower(email) = 'jrhm95@gmail.com';

create or replace function public.is_master()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select is_master from public.accounts where user_id = auth.uid()), false);
$$;
grant execute on function public.is_master() to anon, authenticated;

-- Candado de cambios a cuentas (reemplaza el de v9.sql).
create or replace function public.guard_account_update()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  me public.accounts;
begin
  -- SQL Editor / service role: sin restricciones.
  if auth.uid() is null then
    return new;
  end if;
  select * into me from public.accounts where user_id = auth.uid();

  if new.is_master is distinct from old.is_master then
    raise exception 'El admin master solo se cambia desde Supabase';
  end if;
  if old.is_master and (not new.is_admin or new.admin_sport is not null) then
    raise exception 'Al admin master no se le puede quitar el admin';
  end if;
  if (new.is_admin is distinct from old.is_admin or new.admin_sport is distinct from old.admin_sport)
     and not coalesce(me.is_master, false) then
    raise exception 'Solo el admin master puede cambiar quién es admin';
  end if;

  -- Admin de un solo deporte: solo liga/desliga jugadores de su deporte.
  if me.admin_sport = 'softbol' and new.fc_player_id is distinct from old.fc_player_id then
    raise exception 'Solo puedes ligar cuentas a jugadores de Sóftbol';
  end if;
  if me.admin_sport = 'futbol' and new.player_id is distinct from old.player_id then
    raise exception 'Solo puedes ligar cuentas a jugadores de Fútbol';
  end if;
  return new;
end;
$$;

drop trigger if exists accounts_guard_update on public.accounts;
create trigger accounts_guard_update
  before update on public.accounts
  for each row execute function public.guard_account_update();

-- Borrar filas de accounts directo (sin la función de abajo): solo el master.
drop policy if exists "accounts_delete_admin" on public.accounts;
create policy "accounts_delete_admin" on public.accounts
  for delete to authenticated
  using (public.is_master());

create or replace function public.admin_delete_account(uid uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  target public.accounts;
begin
  if not public.is_full_admin() then
    raise exception 'Solo un admin de los dos deportes puede eliminar cuentas';
  end if;
  if uid = auth.uid() then
    raise exception 'No puedes eliminar tu propia cuenta';
  end if;
  select * into target from public.accounts where user_id = uid;
  if coalesce(target.is_master, false) then
    raise exception 'La cuenta del admin master no se puede eliminar';
  end if;
  if coalesce(target.is_admin, false) and not public.is_master() then
    raise exception 'Solo el admin master puede eliminar la cuenta de un admin';
  end if;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.admin_delete_account(uuid) from public, anon;
grant execute on function public.admin_delete_account(uuid) to authenticated;
