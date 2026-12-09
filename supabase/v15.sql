-- v15: los lesionados (INJURED), solo con sesión iniciada.
--
-- En el sitio solo salen como la medalla "Fragile", que ya se ve solo con
-- sesión; aquí se quitan también de los datos públicos, igual que los pagos
-- (v13.sql) y las fotos (v14.sql).
--
-- Correr en el SQL Editor de Supabase DESPUÉS de v13.sql y v14.sql (este
-- reemplaza los snapshots de v14 con todo lo de antes más INJURED). Se
-- puede volver a correr.

-- 1. site_data ------------------------------------------------------------
drop policy if exists "site_data_public_read" on public.site_data;
create policy "site_data_public_read" on public.site_data
  for select using (key not in ('DUES_PAID', 'FC_DUES_PAID', 'INJURED') or auth.uid() is not null);

-- 2. Los snapshots (mismos de v14.sql, más INJURED) --------------------------
create or replace function public.softbol_snapshot()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'players', coalesce((
      select jsonb_agg(
        case
          when auth.uid() is null then
            (p.data - array['birthdayMonth', 'birthdayDay', 'avatar', 'photo']) || jsonb_build_object('id', p.id)
          else
            p.data
              || jsonb_build_object('id', p.id)
              || jsonb_strip_nulls(jsonb_build_object('avatar', public.avatar_url(p.id || '/avatar')))
        end
        order by p.sort, p.id)
      from public.players p
    ), '[]'::jsonb),
    'games', coalesce((select jsonb_agg(g.data || jsonb_build_object('id', g.id) order by g.data ->> 'date', g.data ->> 'time', g.sort, g.id) from public.games g), '[]'::jsonb),
    'site', coalesce((
      select jsonb_object_agg(s.key, s.data)
      from public.site_data s
      where s.key not like 'FC\_%'
        and (s.key not in ('DUES_PAID', 'INJURED') or auth.uid() is not null)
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
        case
          when auth.uid() is null then
            (p.data - 'photo') || jsonb_build_object('id', p.id)
          else
            p.data
              || jsonb_build_object('id', p.id)
              || jsonb_strip_nulls(jsonb_build_object('photo', public.avatar_url('fc/' || p.id || '/avatar')))
        end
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
