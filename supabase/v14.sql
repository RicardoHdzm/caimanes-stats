-- v14: las fotos de perfil que suben los jugadores, solo con sesión iniciada.
--
--   - softbol_snapshot / fc_snapshot: sin sesión, los jugadores salen sin el
--     link de su foto (players.avatar en sóftbol, fc_players.photo en
--     fútbol). Incluye también lo de v13.sql (sin cumpleaños ni pagos sin
--     sesión): correr v13.sql primero y luego este.
--   - Storage (bucket "avatars"): ya no se puede LISTAR sin sesión, así que
--     sin cuenta no hay forma de saber quién subió foto.
--
-- Ojo: si el bucket "avatars" está marcado como público en Supabase, quien
-- ya tenga (o adivine) el link directo de una foto todavía puede abrirla.
-- Cerrar eso del todo es otro paso (bucket privado + links firmados).
--
-- Correr una vez en el SQL Editor de Supabase, DESPUÉS de subir los
-- archivos del sitio. Se puede volver a correr.

-- 1. Los snapshots --------------------------------------------------------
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

-- 2. Storage: listar las fotos, solo con sesión -----------------------------
drop policy if exists "avatars_read_public" on storage.objects;
create policy "avatars_read_public" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars');
