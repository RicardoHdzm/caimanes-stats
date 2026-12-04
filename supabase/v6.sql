-- v6: la foto subida por cada jugador sale SIEMPRE la más reciente.
--
-- Antes (v4) el link de la foto se copiaba a los datos del jugador al subirla,
-- pero si ese paso no corría (p. ej. alguien con la app vieja en caché), sus
-- datos seguían apuntando a la foto anterior. Ahora los datos que carga el
-- sitio (softbol_snapshot / fc_snapshot) arman el link directo desde Storage
-- en cada carga, con "?v=" = fecha de la foto: foto nueva = link nuevo.
--
--   Sóftbol: avatars/<id>/avatar     → players.avatar
--   Fútbol:  avatars/fc/<id>/avatar  → fc_players.photo (si no subió foto,
--            se queda su personaje de siempre)
--
-- Correr una vez en el SQL Editor de Supabase. Se puede volver a correr.

create or replace function public.avatar_url(path text)
returns text
language sql stable security definer set search_path = public
as $$
  select 'https://qxyksowjjwknyohnixzw.supabase.co/storage/v1/object/public/avatars/' || o.name || '?v='
         || (extract(epoch from coalesce(o.updated_at, o.created_at)) * 1000)::bigint
  from storage.objects o
  where o.bucket_id = 'avatars' and o.name = path
  limit 1;
$$;

create or replace function public.softbol_snapshot()
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'players', coalesce((
      select jsonb_agg(
        p.data
          || jsonb_build_object('id', p.id)
          || jsonb_strip_nulls(jsonb_build_object('avatar', public.avatar_url(p.id || '/avatar')))
        order by p.sort, p.id)
      from public.players p
    ), '[]'::jsonb),
    'games', coalesce((select jsonb_agg(g.data || jsonb_build_object('id', g.id) order by g.data ->> 'date', g.data ->> 'time', g.sort, g.id) from public.games g), '[]'::jsonb),
    'site', coalesce((select jsonb_object_agg(s.key, s.data) from public.site_data s where s.key not like 'FC\_%'), '{}'::jsonb)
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
    'site', coalesce((select jsonb_object_agg(s.key, s.data) from public.site_data s where s.key like 'FC\_%'), '{}'::jsonb)
  );
$$;
grant execute on function public.fc_snapshot() to anon, authenticated;
