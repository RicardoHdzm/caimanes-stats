-- v9: admins de un solo deporte.
--
--   accounts.is_admin + accounts.admin_sport:
--     is_admin = true, admin_sport = null       → admin de los dos deportes
--     is_admin = true, admin_sport = 'softbol'  → solo Sóftbol
--     is_admin = true, admin_sport = 'futbol'   → solo Fútbol
--
-- Un admin de un deporte solo puede escribir los datos de ese deporte
-- (jugadores, juegos/partidos, sus llaves de site_data, fotos) y ligar
-- cuentas a jugadores de ese deporte. Hacer o quitar admins y eliminar
-- cuentas queda solo para los admins de los dos deportes.
--
-- Correr una vez en el SQL Editor de Supabase (después de v8.sql). Se puede
-- volver a correr.

alter table public.accounts add column if not exists admin_sport text;
alter table public.accounts drop constraint if exists accounts_admin_sport_check;
alter table public.accounts add constraint accounts_admin_sport_check
  check (admin_sport is null or admin_sport in ('softbol', 'futbol'));

-- ¿Admin de este deporte? (los de los dos deportes cuentan para ambos)
create or replace function public.is_admin_of(sport text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select is_admin and (admin_sport is null or admin_sport = sport)
    from public.accounts where user_id = auth.uid()
  ), false);
$$;
grant execute on function public.is_admin_of(text) to anon, authenticated;

-- ¿Admin de los dos deportes?
create or replace function public.is_full_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((
    select is_admin and admin_sport is null
    from public.accounts where user_id = auth.uid()
  ), false);
$$;
grant execute on function public.is_full_admin() to anon, authenticated;

-- is_admin() sigue siendo "admin de lo que sea": ver la lista de cuentas y
-- el historial.

-- 1. Datos de cada deporte ---------------------------------------------------
drop policy if exists "players_admin_write" on public.players;
create policy "players_admin_write" on public.players for all to authenticated
  using (public.is_admin_of('softbol')) with check (public.is_admin_of('softbol'));

drop policy if exists "games_admin_write" on public.games;
create policy "games_admin_write" on public.games for all to authenticated
  using (public.is_admin_of('softbol')) with check (public.is_admin_of('softbol'));

drop policy if exists "fc_players_admin_write" on public.fc_players;
create policy "fc_players_admin_write" on public.fc_players for all to authenticated
  using (public.is_admin_of('futbol')) with check (public.is_admin_of('futbol'));

drop policy if exists "fc_matches_admin_write" on public.fc_matches;
create policy "fc_matches_admin_write" on public.fc_matches for all to authenticated
  using (public.is_admin_of('futbol')) with check (public.is_admin_of('futbol'));

-- site_data: las llaves FC_... son del fútbol; las demás, del sóftbol.
drop policy if exists "site_data_admin_write" on public.site_data;
create policy "site_data_admin_write" on public.site_data for all to authenticated
  using (public.is_admin_of(case when key like 'FC\_%' then 'futbol' else 'softbol' end))
  with check (public.is_admin_of(case when key like 'FC\_%' then 'futbol' else 'softbol' end));

-- Fotos: avatars/fc/... es del fútbol; lo demás, del sóftbol (ver v7.sql).
drop policy if exists "avatars_insert_admin" on storage.objects;
create policy "avatars_insert_admin" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and public.is_admin_of(case when name like 'fc/%' then 'futbol' else 'softbol' end));

drop policy if exists "avatars_update_admin" on storage.objects;
create policy "avatars_update_admin" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and public.is_admin_of(case when name like 'fc/%' then 'futbol' else 'softbol' end));

-- 2. Cuentas -----------------------------------------------------------------
-- Cualquier admin puede editar cuentas (RLS de v2.sql), pero este candado
-- revisa QUÉ cambia: un admin de un deporte solo puede ligar/desligar el
-- jugador de su deporte; cambiar quién es admin, solo los de los dos.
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

  if me.is_admin and me.admin_sport is null then
    if new.user_id = auth.uid() and (not new.is_admin or new.admin_sport is not null) then
      raise exception 'No puedes quitarte el admin a ti mismo';
    end if;
    return new;
  end if;

  if new.is_admin is distinct from old.is_admin or new.admin_sport is distinct from old.admin_sport then
    raise exception 'Solo un admin de los dos deportes puede cambiar quién es admin';
  end if;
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

drop policy if exists "accounts_delete_admin" on public.accounts;
create policy "accounts_delete_admin" on public.accounts
  for delete to authenticated
  using (public.is_full_admin());

-- Eliminar cuentas (v8.sql): solo admins de los dos deportes.
create or replace function public.admin_delete_account(uid uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_full_admin() then
    raise exception 'Solo un admin de los dos deportes puede eliminar cuentas';
  end if;
  if uid = auth.uid() then
    raise exception 'No puedes eliminar tu propia cuenta';
  end if;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.admin_delete_account(uuid) from public, anon;
grant execute on function public.admin_delete_account(uuid) to authenticated;
