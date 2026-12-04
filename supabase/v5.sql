-- v5: cada jugador puede cambiar su número de jersey desde #/editar-perfil.
--   · Sóftbol: set_my_player_fields ahora también acepta "number".
--   · Fútbol: nueva set_my_fc_number(num).
-- Número válido: 1–99, o "00"–"09" (con cero adelante se guarda como texto,
-- igual que en el admin). No se puede repetir: en sóftbol con nadie del
-- roster de la temporada actual; en fútbol con nadie de la plantilla.
--
-- Correr una vez en el SQL Editor de Supabase (después de v4.sql). Se puede
-- volver a correr.

-- Número como se guarda en el jsonb (null = no válido).
create or replace function public.jersey_value(raw text)
returns jsonb
language sql immutable
as $$
  select case
    when raw ~ '^0[0-9]$' then to_jsonb(raw)
    when raw ~ '^[0-9]{1,2}$' and raw::int between 1 and 99 then to_jsonb(raw::int)
    else null
  end;
$$;

-- 1. Sóftbol ------------------------------------------------------------------
create or replace function public.set_my_player_fields(fields jsonb)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  pid text := public.current_player_id();
  allowed jsonb;
  removed text[];
  result jsonb;
  num jsonb;
  season int;
begin
  if pid is null then
    raise exception 'Tu cuenta todavía no está ligada a un jugador';
  end if;

  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into allowed
  from jsonb_each(fields)
  where key in ('number', 'walkup', 'birthdayMonth', 'birthdayDay');

  if allowed ? 'number' then
    num := public.jersey_value(allowed ->> 'number');
    if num is null then
      raise exception 'El número va del 1 al 99 (o del 00 al 09).';
    end if;
    select (data ->> 'seasonsTotal')::int into season from public.site_data where key = 'TEAM';
    if exists (
      select 1 from public.players p
      where p.id <> pid
        and p.data ->> 'number' = num #>> '{}'
        and (season is null or p.data -> 'seasons' @> to_jsonb(season))
    ) then
      raise exception 'Ese número ya lo trae alguien del equipo.';
    end if;
    allowed := allowed || jsonb_build_object('number', num);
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
  set data = (data - removed) || jsonb_strip_nulls(allowed), updated_at = now()
  where id = pid
  returning data || jsonb_build_object('id', id) into result;

  return result;
end;
$$;
grant execute on function public.set_my_player_fields(jsonb) to authenticated;

-- 2. Fútbol -------------------------------------------------------------------
create or replace function public.set_my_fc_number(num text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  pid text := public.current_fc_player_id();
  val jsonb := public.jersey_value(num);
  result jsonb;
begin
  if pid is null then
    raise exception 'Tu cuenta todavía no está ligada a un jugador de fútbol';
  end if;
  if val is null then
    raise exception 'El número va del 1 al 99 (o del 00 al 09).';
  end if;
  if exists (select 1 from public.fc_players p where p.id <> pid and p.data ->> 'number' = val #>> '{}') then
    raise exception 'Ese número ya lo trae alguien del equipo.';
  end if;
  update public.fc_players
  set data = data || jsonb_build_object('number', val), updated_at = now()
  where id = pid
  returning data || jsonb_build_object('id', id) into result;
  return result;
end;
$$;
grant execute on function public.set_my_fc_number(text) to authenticated;
