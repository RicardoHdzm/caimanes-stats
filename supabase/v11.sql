-- v11: votación del Jugador del partido de Caimanes FC (js/fc/votes.js).
-- Igual que mvp_votes del sóftbol: un voto por jugador por partido, lectura
-- pública, y solo vota (y solo recibe votos) quien jugó ese partido: estuvo
-- en la alineación, anotó, asistió o vio tarjeta (fc_played_in).
--
-- Correr una vez en el SQL Editor de Supabase (después de v10.sql). Se puede
-- volver a correr.

create table if not exists public.fc_mvp_votes (
  match_id text not null,
  voter_player_id text not null,
  voted_player_id text not null,
  created_at timestamptz not null default now(),
  primary key (match_id, voter_player_id)
);
alter table public.fc_mvp_votes enable row level security;

create or replace function public.fc_played_in(p_match text, p_player text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.fc_matches m
    where m.id = p_match
      and (
        coalesce(m.data -> 'lineup', '[]') ? p_player
        or coalesce(m.data -> 'goals', '[]') @> jsonb_build_array(jsonb_build_object('player', p_player))
        or coalesce(m.data -> 'goals', '[]') @> jsonb_build_array(jsonb_build_object('assist', p_player))
        or coalesce(m.data -> 'cards', '[]') @> jsonb_build_array(jsonb_build_object('player', p_player))
      )
  );
$$;
grant execute on function public.fc_played_in(text, text) to anon, authenticated;

drop policy if exists "fc_votes_public_read" on public.fc_mvp_votes;
create policy "fc_votes_public_read" on public.fc_mvp_votes
  for select using (true);

drop policy if exists "fc_votes_insert_own" on public.fc_mvp_votes;
create policy "fc_votes_insert_own" on public.fc_mvp_votes
  for insert to authenticated
  with check (
    voter_player_id = public.current_fc_player_id()
    and voted_player_id <> voter_player_id
    and public.fc_played_in(match_id, voter_player_id)
    and public.fc_played_in(match_id, voted_player_id)
  );

drop policy if exists "fc_votes_update_own" on public.fc_mvp_votes;
create policy "fc_votes_update_own" on public.fc_mvp_votes
  for update to authenticated
  using (voter_player_id = public.current_fc_player_id())
  with check (
    voter_player_id = public.current_fc_player_id()
    and voted_player_id <> voter_player_id
    and public.fc_played_in(match_id, voter_player_id)
    and public.fc_played_in(match_id, voted_player_id)
  );

drop policy if exists "fc_votes_delete_own" on public.fc_mvp_votes;
create policy "fc_votes_delete_own" on public.fc_mvp_votes
  for delete to authenticated
  using (voter_player_id = public.current_fc_player_id());

grant select on public.fc_mvp_votes to anon, authenticated;
grant insert, update, delete on public.fc_mvp_votes to authenticated;
