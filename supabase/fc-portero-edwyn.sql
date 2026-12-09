-- Caimanes FC: Edwyn Pompa es el portero (posición POR en su perfil). Con
-- esto la alineación ideal de fútbol 8 (#/alineacion en /futbol) lo pone en
-- la portería. Correr en el SQL Editor de Supabase.
update public.fc_players
set data = jsonb_set(data, '{position}', '"POR"'), updated_at = now()
where id = 'edwyn-pompa';
