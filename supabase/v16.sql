-- v16: notificaciones de la app (Sóftbol).
--
--   1. push_subscriptions: los aparatos donde un jugador activó las
--      notificaciones (#/cuenta → Notificaciones, ver js/push.js). Solo se
--      guardan y se borran con las funciones de abajo (cada quien los suyos);
--      quien los lee para mandar es la Edge Function "send-push" (con la
--      llave de servicio).
--   2. push_log: lo que ya se mandó solo (el aviso de "día de juego"), para
--      no repetirlo.
--   3. Tarea diaria a las 9:00 am de Culiacán (16:00 UTC): le pide a
--      "send-push" que avise si hoy hay juego.
--
-- Correr una vez en el SQL Editor de Supabase, DESPUÉS de crear la Edge
-- Function "send-push" (ver supabase/functions/send-push/index.ts). Se
-- puede volver a correr.

-- 1. Suscripciones ---------------------------------------------------------
create table if not exists public.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  sport text not null default 'softbol',
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
-- Sin políticas a propósito: nadie la lee ni la escribe directo, solo con
-- las funciones de abajo (y la Edge Function con la llave de servicio).

-- Guarda (o pasa a tu cuenta) la suscripción de este aparato. Si el aparato
-- era de otra cuenta (cambiaron de sesión), ahora es tuya.
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_sport text default 'softbol')
returns void
language sql security definer set search_path = public
as $$
  insert into public.push_subscriptions (endpoint, user_id, sport, p256dh, auth)
  select p_endpoint, auth.uid(), coalesce(p_sport, 'softbol'), p_p256dh, p_auth
  where auth.uid() is not null
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        sport = excluded.sport,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        updated_at = now();
$$;
revoke all on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

-- Desactivar en este aparato.
create or replace function public.delete_push_subscription(p_endpoint text)
returns void
language sql security definer set search_path = public
as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;
revoke all on function public.delete_push_subscription(text) from public, anon;
grant execute on function public.delete_push_subscription(text) to authenticated;

-- 2. Registro de avisos automáticos ----------------------------------------
create table if not exists public.push_log (
  key text primary key,
  sent_at timestamptz not null default now()
);
alter table public.push_log enable row level security;

-- 3. Aviso diario de "día de juego" ------------------------------------------
-- Si estas dos líneas marcan error, actívalas a mano en Supabase →
-- Database → Extensions (pg_cron y pg_net) y vuelve a correr el archivo.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'caimanes-dia-de-juego';
select cron.schedule(
  'caimanes-dia-de-juego',
  '0 16 * * *',
  $job$
  select net.http_post(
    url := 'https://qxyksowjjwknyohnixzw.supabase.co/functions/v1/send-push',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF4eWtzb3dqandrbnlvaG5peHp3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg0NTM4NTQsImV4cCI6MjEwNDAyOTg1NH0.QOjYf-3q3-wF-s6k-fAsAHhkCx4QhobHaJ0W0YcRAko"}'::jsonb,
    body := '{"action": "game-day"}'::jsonb
  );
  $job$
);
