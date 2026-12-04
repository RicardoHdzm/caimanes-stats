-- ============================================================================
-- Caimanes — v2: los datos viven en la base, registro de cuentas y admin.
-- Pegar en Supabase → SQL Editor → New query → Run. Se puede correr más de
-- una vez sin errores (todo es "if not exists" / "or replace").
--
-- Orden: 1) este archivo, 2) supabase/seed.sql (los datos actuales de
-- js/data.js y js/fc/data.js). supabase/cleanup.sql es aparte y opcional.
--
-- Qué cambia respecto a schema.sql (v1):
--   · Cuentas: cada jugador se registra solo (correo + contraseña) y el admin
--     liga esa cuenta a su jugador desde admin.html → Cuentas. Ya no hay
--     player_whitelist a mano: la tabla `accounts` se llena sola al
--     registrarse (trigger en auth.users).
--   · Datos: jugadores, juegos, calendario, pagos, playoffs, tablas,
--     patrocinadores (sóftbol y fútbol) salen de aquí, no del código. Cada
--     registro guarda su objeto completo en `data` (jsonb), con el mismo
--     formato que tenía en js/data.js.
--   · Solo el admin escribe esos datos (RLS con is_admin()). Cada jugador
--     edita lo suyo (posición, canción, bio, cumpleaños) con
--     set_my_player_fields().
--   · Voto de MVP: solo quien jugó ese juego puede votar (lo valida la base,
--     no solo la página).
--   · data_history guarda la versión anterior de cada registro que se edita
--     o borra, por si hay que deshacer algo.
-- ============================================================================

-- 1. Cuentas ------------------------------------------------------------------
create table if not exists public.accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text check (char_length(display_name) <= 80),
  player_id text unique,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.accounts enable row level security;

-- ¿La sesión actual es de un admin? security definer: lee accounts sin pasar
-- por sus propias políticas (si no, la política de abajo se llamaría a sí
-- misma).
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((select is_admin from public.accounts where user_id = auth.uid()), false);
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- "¿Quién soy?" — ahora por la cuenta ligada, ya no por player_whitelist. Las
-- políticas viejas (mvp_votes, avatars...) la siguen usando tal cual.
create or replace function public.current_player_id()
returns text
language sql stable security definer set search_path = public
as $$
  select player_id from public.accounts where user_id = auth.uid();
$$;
grant execute on function public.current_player_id() to anon, authenticated;

drop policy if exists "accounts_select_own_or_admin" on public.accounts;
create policy "accounts_select_own_or_admin" on public.accounts
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "accounts_update_admin" on public.accounts;
create policy "accounts_update_admin" on public.accounts
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "accounts_delete_admin" on public.accounts;
create policy "accounts_delete_admin" on public.accounts
  for delete to authenticated
  using (public.is_admin());

grant select, update, delete on public.accounts to authenticated;

-- Al registrarse alguien (auth.users), su fila en accounts — sin jugador
-- ligado todavía. El nombre viene del formulario de registro.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.accounts (user_id, email, display_name)
  values (new.id, new.email, nullif(trim(new.raw_user_meta_data ->> 'name'), ''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Las cuentas que ya existían (dadas de alta a mano en v1): su fila, ligada
-- al jugador que tenían en player_whitelist.
do $$
begin
  insert into public.accounts (user_id, email)
  select u.id, u.email from auth.users u
  on conflict (user_id) do nothing;

  if to_regclass('public.player_whitelist') is not null then
    update public.accounts a
    set player_id = w.player_id
    from public.player_whitelist w
    where lower(w.email) = lower(a.email)
      and a.player_id is null
      and not exists (select 1 from public.accounts b where b.player_id = w.player_id);
  end if;
end;
$$;

-- El admin de siempre.
update public.accounts set is_admin = true where lower(email) = 'jrhm95@gmail.com';

-- 2. Datos --------------------------------------------------------------------
-- Una tabla por lista (jugadores, juegos...) y site_data para lo demás (TEAM,
-- SEASONS, DUES_PAID, PLAYOFFS, SCHEDULE, STANDINGS..., una fila por llave,
-- con el mismo nombre que tenía en js/data.js; las del fútbol empiezan con
-- FC_). `sort` es el orden en la lista.
create table if not exists public.players (
  id text primary key,
  sort int not null default 0,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.games (
  id text primary key,
  sort int not null default 0,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.fc_players (
  id text primary key,
  sort int not null default 0,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.fc_matches (
  id text primary key,
  sort int not null default 0,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.site_data (
  key text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Historial: la versión anterior de cada fila que se edita o se borra.
create table if not exists public.data_history (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text not null,
  old_data jsonb,
  action text not null,
  changed_by uuid default auth.uid(),
  changed_at timestamptz not null default now()
);
alter table public.data_history enable row level security;
drop policy if exists "history_admin_read" on public.data_history;
create policy "history_admin_read" on public.data_history
  for select to authenticated using (public.is_admin());
grant select on public.data_history to authenticated;

create or replace function public.track_data_change()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  rid text := coalesce(to_jsonb(old) ->> 'id', to_jsonb(old) ->> 'key');
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if new.data is distinct from old.data then
      insert into public.data_history (table_name, row_id, old_data, action)
      values (tg_table_name, rid, old.data, 'update');
    end if;
    return new;
  end if;
  insert into public.data_history (table_name, row_id, old_data, action)
  values (tg_table_name, rid, old.data, 'delete');
  return old;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array['players', 'games', 'fc_players', 'fc_matches', 'site_data'] loop
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists "%s_public_read" on public.%I', t, t);
    execute format('create policy "%s_public_read" on public.%I for select using (true)', t, t);

    execute format('drop policy if exists "%s_admin_write" on public.%I', t, t);
    execute format(
      'create policy "%s_admin_write" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())',
      t, t
    );

    execute format('grant select on public.%I to anon, authenticated', t);
    execute format('grant insert, update, delete on public.%I to authenticated', t);

    execute format('drop trigger if exists %s_history on public.%I', t, t);
    execute format(
      'create trigger %s_history before update or delete on public.%I for each row execute function public.track_data_change()',
      t, t
    );
  end loop;
end;
$$;

-- Todo lo del sóftbol en UNA consulta (lo que carga js/data.js al abrir el
-- sitio). Mismo formato que tenían las constantes de js/data.js.
create or replace function public.softbol_snapshot()
returns jsonb
language sql stable
as $$
  select jsonb_build_object(
    'players', coalesce((select jsonb_agg(p.data || jsonb_build_object('id', p.id) order by p.sort, p.id) from public.players p), '[]'::jsonb),
    'games', coalesce((select jsonb_agg(g.data || jsonb_build_object('id', g.id) order by g.data ->> 'date', g.data ->> 'time', g.sort, g.id) from public.games g), '[]'::jsonb),
    'site', coalesce((select jsonb_object_agg(s.key, s.data) from public.site_data s where s.key not like 'FC\_%'), '{}'::jsonb)
  );
$$;
grant execute on function public.softbol_snapshot() to anon, authenticated;

-- Lo mismo para el fútbol (js/fc/data.js).
create or replace function public.fc_snapshot()
returns jsonb
language sql stable
as $$
  select jsonb_build_object(
    'players', coalesce((select jsonb_agg(p.data || jsonb_build_object('id', p.id) order by p.sort, p.id) from public.fc_players p), '[]'::jsonb),
    'matches', coalesce((select jsonb_agg(m.data || jsonb_build_object('id', m.id) order by m.data ->> 'date', m.data ->> 'time', m.sort, m.id) from public.fc_matches m), '[]'::jsonb),
    'site', coalesce((select jsonb_object_agg(s.key, s.data) from public.site_data s where s.key like 'FC\_%'), '{}'::jsonb)
  );
$$;
grant execute on function public.fc_snapshot() to anon, authenticated;

-- 3. Lo que cada jugador edita de sí mismo ---------------------------------------
-- Solo estas llaves de su propia fila en players: position, walkup, bio,
-- birthdayMonth, birthdayDay. Un valor null borra esa llave.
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
  where key in ('position', 'walkup', 'bio', 'birthdayMonth', 'birthdayDay');

  if char_length(coalesce(allowed ->> 'position', '')) > 20 then
    raise exception 'Posición demasiado larga';
  end if;
  if char_length(coalesce(allowed ->> 'bio', '')) > 160 then
    raise exception 'El estado puede tener hasta 160 caracteres';
  end if;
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

-- 4. Voto de MVP: solo quien jugó ------------------------------------------------
-- "Jugó" = aparece en bateo, pitcheo o fildeo de ese juego (igual que
-- gamesPlayedByPlayer en js/stats.js). Busca en games y en los juegos de
-- PLAYOFFS.
create or replace function public.played_in(p_game text, p_player text)
returns boolean
language sql stable security definer set search_path = public
as $$
  with g as (
    select data from public.games where id = p_game
    union all
    select pg from public.site_data s, jsonb_path_query(s.data, '$[*].rounds[*].games[*]') pg
    where s.key = 'PLAYOFFS' and pg ->> 'id' = p_game
  )
  select exists (
    select 1 from g
    where coalesce(g.data -> 'batting', '[]') @> jsonb_build_array(jsonb_build_object('playerId', p_player))
       or coalesce(g.data -> 'pitching', '[]') @> jsonb_build_array(jsonb_build_object('playerId', p_player))
       or coalesce(g.data -> 'fielding', '[]') @> jsonb_build_array(jsonb_build_object('playerId', p_player))
  );
$$;
grant execute on function public.played_in(text, text) to anon, authenticated;

drop policy if exists "votes_insert_own" on public.mvp_votes;
create policy "votes_insert_own" on public.mvp_votes
  for insert to authenticated
  with check (
    voter_player_id = public.current_player_id()
    and public.played_in(game_id, voter_player_id)
    and public.played_in(game_id, voted_player_id)
  );

drop policy if exists "votes_update_own" on public.mvp_votes;
create policy "votes_update_own" on public.mvp_votes
  for update to authenticated
  using (voter_player_id = public.current_player_id())
  with check (
    voter_player_id = public.current_player_id()
    and public.played_in(game_id, voter_player_id)
    and public.played_in(game_id, voted_player_id)
  );
