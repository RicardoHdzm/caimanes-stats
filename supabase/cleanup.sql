-- OPCIONAL — borra las tablas viejas que ya no usa el sitio (asistencia,
-- muro, comentarios, anuncios, y las que v2.sql reemplazó: posiciones,
-- canciones, perfiles y pagos ahora viven en `players` / `site_data`, y
-- `player_whitelist` en `accounts`).
--
-- ⚠️ ES PERMANENTE: lo que haya en estas tablas se pierde (confirmaciones de
-- asistencia, comentarios, anuncios, reacciones). Córrelo solo cuando ya
-- hayas revisado que el sitio nuevo funciona bien. Se corre una sola vez en
-- Supabase → SQL Editor.

drop table if exists public.game_rsvps cascade;
drop table if exists public.comment_likes cascade;
drop table if exists public.comments cascade;
drop table if exists public.announcement_likes cascade;
drop table if exists public.announcements cascade;
drop table if exists public.feed_reactions cascade;
drop table if exists public.player_dues cascade;
drop table if exists public.player_positions cascade;
drop table if exists public.player_walkups cascade;
drop table if exists public.player_profiles cascade;
drop table if exists public.player_whitelist cascade;
