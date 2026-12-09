-- v12: fuera las fotos de personajes. Los jugadores de Caimanes FC que
-- tenían un personaje guardado como foto (assets/players/fc/personajes/...)
-- se quedan sin foto: sale su número hasta que suban la suya desde
-- "Editar perfil". Las fotos que ya subieron (Storage) no se tocan.
--
-- Correr una vez en el SQL Editor de Supabase. Se puede volver a correr.

update public.fc_players
set data = data - 'photo', updated_at = now()
where data ->> 'photo' like '%/personajes/%';

-- Por si alguno del sóftbol trae una ruta fija vieja a assets/players/.
update public.players
set data = data - 'photo', updated_at = now()
where data ->> 'photo' like 'assets/players/%';
