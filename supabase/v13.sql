-- v13: el estado de pago y los cumpleaños, solo con sesión iniciada.
--
-- Hasta ahora el sitio solo los escondía de la página, pero venían en los
-- datos públicos: cualquiera podía leerlos directo de la base. Desde aquí:
--
--   - site_data: DUES_PAID (sóftbol) y FC_DUES_PAID (fútbol) solo los lee
--     una cuenta con sesión. Lo demás (TEAM, SCHEDULE...) sigue público.
--   - players: la tabla ya no se lee directo sin sesión (el sitio la lee con
--     softbol_snapshot, que sí es pública).
--   - softbol_snapshot / fc_snapshot: sin sesión, los jugadores salen sin
--     birthdayMonth / birthdayDay y el site sin DUES_PAID / FC_DUES_PAID.
--     Con sesión salen completos (el sitio manda la sesión al pedirlos, ver
--     js/remote-data.js).
--
-- Correr una vez en el SQL Editor de Supabase. Se puede volver a correr.

-- 1. site_data ------------------------------------------------------------
drop policy if exists "site_data_public_read" on public.site_data;
create policy "site_data_public_read" on public.site_data
  for select using (key not in ('DUES_PAID', 'FC_DUES_PAID') or auth.uid() is not null);

-- 2. players --------------------------------------------------------------
drop policy if exists "players_public_read" on public.players;
create policy "players_public_read" on public.players
  for select to authenticated using (true);
revoke select on public.players from anon;

-- 3. Los snapshots --------------------------------------------------------
-- Mismos que en v6.sql, más el filtro de arriba.
create or replace function public.softbol_snapshot()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'players', coalesce((
      select jsonb_agg(
        (p.data - case when auth.uid() is null then array['birthdayMonth', 'birthdayDay'] else array[]::text[] end)
          || jsonb_build_object('id', p.id)
          || jsonb_strip_nulls(jsonb_build_object('avatar', public.avatar_url(p.id || '/avatar')))
        order by p.sort, p.id)
      from public.players p
    ), '[]'::jsonb),
    'games', coalesce((select jsonb_agg(g.data || jsonb_build_object('id', g.id) order by g.data ->> 'date', g.data ->> 'time', g.sort, g.id) from public.games g), '[]'::jsonb),
    'site', coalesce((
      select jsonb_object_agg(s.key, s.data)
      from public.site_data s
      where s.key not like 'FC\_%'
        and (s.key <> 'DUES_PAID' or auth.uid() is not null)
    ), '{}'::jsonb)
  );
$$;
grant execute on function public.softbol_snapshot() to anon, authenticated;

create or replace function public.fc_snapshot()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'players', coalesce((
      select jsonb_agg(
        p.data
          || jsonb_build_object('id', p.id)
          || jsonb_strip_nulls(jsonb_build_object('photo', public.avatar_url('fc/' || p.id || '/avatar')))
        order by p.sort, p.id)
      from public.fc_players p
    ), '[]'::jsonb),
    'matches', coalesce((select jsonb_agg(m.data || jsonb_build_object('id', m.id) order by m.data ->> 'date', m.data ->> 'time', m.sort, m.id) from public.fc_matches m), '[]'::jsonb),
    'site', coalesce((
      select jsonb_object_agg(s.key, s.data)
      from public.site_data s
      where s.key like 'FC\_%'
        and (s.key <> 'FC_DUES_PAID' or auth.uid() is not null)
    ), '{}'::jsonb)
  );
$$;
grant execute on function public.fc_snapshot() to anon, authenticated;
