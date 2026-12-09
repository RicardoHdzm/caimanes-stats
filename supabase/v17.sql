-- v17: aviso a los admins cuando alguien crea una cuenta.
--
-- Al insertarse una fila en accounts (la crea handle_new_user al
-- registrarse alguien, ver v2.sql/v3.sql), se le pide a la Edge Function
-- "send-push" que avise a los admins de ese deporte que activaron las
-- notificaciones. La función revisa que la cuenta de verdad sea nueva y
-- avisa una sola vez (push_log), así que este llamado no se puede usar para
-- mandar avisos a mano.
--
-- pg_net manda el llamado DESPUÉS de que se guarda el registro y sin
-- esperar respuesta: si algo falla, el registro no se cae.
--
-- Requiere v16.sql (push_log y pg_net). Correr una vez en el SQL Editor.

create or replace function public.notify_new_signup()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  begin
    perform net.http_post(
      url := 'https://qxyksowjjwknyohnixzw.supabase.co/functions/v1/send-push',
      headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF4eWtzb3dqandrbnlvaG5peHp3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg0NTM4NTQsImV4cCI6MjEwNDAyOTg1NH0.QOjYf-3q3-wF-s6k-fAsAHhkCx4QhobHaJ0W0YcRAko"}'::jsonb,
      body := jsonb_build_object('action', 'new-signup', 'user_id', new.user_id)
    );
  exception when others then
    -- Sin aviso, pero el registro sigue.
    null;
  end;
  return new;
end;
$$;

drop trigger if exists on_account_created_notify on public.accounts;
create trigger on_account_created_notify
  after insert on public.accounts
  for each row execute function public.notify_new_signup();
