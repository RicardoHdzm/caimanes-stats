-- ============================================================================
-- v3 — correr UNA vez en Supabase → SQL Editor (después de v2.sql).
--
--   · Perfil del jugador (sóftbol): ya no hay "estado"/bio ni puede elegir
--     sus posiciones (las pone el admin). Solo edita canción y cumpleaños.
--   · Fútbol con cuentas propias: cada cuenta se puede ligar a un jugador de
--     sóftbol, a uno de fútbol, o a los dos (columna fc_player_id), y su
--     foto de fútbol es independiente (Storage: avatars/fc/<id>/avatar).
--   · accounts.signup_sport: desde qué sitio se registró (para que en el
--     admin cada deporte vea primero sus cuentas).
-- ============================================================================

-- 1. Sóftbol: el jugador solo edita canción y cumpleaños ----------------------
create or replace function public.set_my_player_fields(fields jsonb)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  pid text := public.current_player_id();
  allowed jsonb;
  removed text[];
  result jsonb;
begin
  if pid is null then
    raise exception 'Tu cuenta todavía no está ligada a un jugador';
  end if;

  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into allowed
  from jsonb_each(fields)
  where key in ('walkup', 'birthdayMonth', 'birthdayDay');

  if allowed ? 'walkup' and jsonb_typeof(allowed -> 'walkup') = 'object' and (
    char_length(coalesce(allowed -> 'walkup' ->> 'title', '')) not between 1 and 120
    or char_length(coalesce(allowed -> 'walkup' ->> 'artist', '')) > 120
    or char_length(coalesce(allowed -> 'walkup' ->> 'url', '')) > 500
  ) then
    raise exception 'Canción inválida';
  end if;
  if (allowed ->> 'birthdayMonth') is not null and (allowed ->> 'birthdayMonth')::int not between 1 and 12 then
    raise exception 'Mes inválido';
  end if;
  if (allowed ->> 'birthdayDay') is not null and (allowed ->> 'birthdayDay')::int not between 1 and 31 then
    raise exception 'Día inválido';
  end if;

  select coalesce(array_agg(key), '{}') into removed from jsonb_each(allowed) where value = 'null'::jsonb;

  update public.players
  set data = (data - removed) || jsonb_strip_nulls(allowed)
  where id = pid
  returning data || jsonb_build_object('id', id) into result;

  return result;
end;
$$;
grant execute on function public.set_my_player_fields(jsonb) to authenticated;

-- El "estado" ya no existe: se quita de todos los jugadores (data_history
-- guarda la versión anterior por si acaso).
update public.players set data = data - 'bio' where data ? 'bio';

-- 2. Cuentas de fútbol ---------------------------------------------------------
alter table public.accounts add column if not exists fc_player_id text unique;
alter table public.accounts add column if not exists signup_sport text;

create or replace function public.current_fc_player_id()
returns text
language sql stable security definer set search_path = public
as $$
  select fc_player_id from public.accounts where user_id = auth.uid();
$$;
grant execute on function public.current_fc_player_id() to anon, authenticated;

-- Al registrarse: también guarda desde qué sitio ("softbol" / "futbol").
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.accounts (user_id, email, display_name, signup_sport)
  values (
    new.id,
    new.email,
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(new.raw_user_meta_data ->> 'sport', '')
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

-- Las cuentas que ya existían eran del sóftbol.
update public.accounts set signup_sport = 'softbol' where signup_sport is null;

-- 3. Foto de fútbol (independiente de la del sóftbol) --------------------------
-- Archivo: avatars/fc/<id del jugador de fútbol>/avatar.
drop policy if exists "avatars_insert_own_fc" on storage.objects;
create policy "avatars_insert_own_fc" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = 'fc'
    and (storage.foldername(name))[2] = public.current_fc_player_id()
  );

drop policy if exists "avatars_update_own_fc" on storage.objects;
create policy "avatars_update_own_fc" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = 'fc'
    and (storage.foldername(name))[2] = public.current_fc_player_id()
  );

-- Después de subirla, el jugador guarda la dirección en su fila de
-- fc_players (`photo`), así sale en todo el sitio de fútbol sin más
-- consultas. Solo acepta la dirección de SU archivo.
create or replace function public.set_my_fc_photo(url text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  pid text := public.current_fc_player_id();
  result jsonb;
begin
  if pid is null then
    raise exception 'Tu cuenta todavía no está ligada a un jugador de fútbol';
  end if;
  if url not like '%/storage/v1/object/public/avatars/fc/' || pid || '/avatar%' then
    raise exception 'Foto inválida';
  end if;
  update public.fc_players
  set data = data || jsonb_build_object('photo', url)
  where id = pid
  returning data || jsonb_build_object('id', id) into result;
  return result;
end;
$$;
grant execute on function public.set_my_fc_photo(text) to authenticated;
