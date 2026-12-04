-- v4: la foto que sube cada jugador (Storage, bucket "avatars") se guarda
-- también en sus datos, para que salga en TODAS las pantallas (power
-- ranking, alineación, estadísticas...), no solo en las que la buscaban
-- aparte en Storage.
--
--   Sóftbol: players.data.avatar  (la foto fija de siempre sigue en `photo`)
--   Fútbol:  fc_players.data.photo (igual que set_my_fc_photo de v3.sql)
--
-- Correr una vez en el SQL Editor de Supabase. Se puede volver a correr.

-- 1. Al subir su foto en #/editar-perfil (sóftbol) ------------------------------
create or replace function public.set_my_photo(url text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  pid text := public.current_player_id();
  result jsonb;
begin
  if pid is null then
    raise exception 'Tu cuenta todavía no está ligada a un jugador';
  end if;
  if url not like '%/storage/v1/object/public/avatars/' || pid || '/avatar%' then
    raise exception 'Foto inválida';
  end if;
  update public.players
  set data = data || jsonb_build_object('avatar', url), updated_at = now()
  where id = pid
  returning data || jsonb_build_object('id', id) into result;
  return result;
end;
$$;
grant execute on function public.set_my_photo(text) to authenticated;

-- 2. Las fotos que ya estaban subidas -------------------------------------------
-- "?v=" con la fecha de la foto: si la cambian, cambia el link y el
-- navegador no se queda con la vieja.
update public.players p
set data = p.data || jsonb_build_object(
  'avatar',
  'https://qxyksowjjwknyohnixzw.supabase.co/storage/v1/object/public/avatars/' || p.id || '/avatar?v='
    || (extract(epoch from coalesce(o.updated_at, o.created_at)) * 1000)::bigint
)
from storage.objects o
where o.bucket_id = 'avatars' and o.name = p.id || '/avatar';

update public.fc_players p
set data = p.data || jsonb_build_object(
  'photo',
  'https://qxyksowjjwknyohnixzw.supabase.co/storage/v1/object/public/avatars/fc/' || p.id || '/avatar?v='
    || (extract(epoch from coalesce(o.updated_at, o.created_at)) * 1000)::bigint
)
from storage.objects o
where o.bucket_id = 'avatars' and o.name = 'fc/' || p.id || '/avatar';
