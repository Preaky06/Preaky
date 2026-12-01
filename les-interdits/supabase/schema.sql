-- ════════════════════════════════════════════════════════════════════════════
-- Mine de rien — schéma Supabase
-- À exécuter dans Supabase > SQL Editor (idempotent : peut être relancé).
--
-- Le temps réel (salon, mot de l'orateur, propositions, chrono) passe par Realtime Broadcast
-- et Presence, qui ne nécessitent aucune table. Ces tables conservent :
--   • rooms        : salons et réservation des codes MR-XXX actifs
--   • room_players : joueurs ayant rejoint chaque salon
--   • game_rounds  : historique des manches (thème, mot, orateur, qui a trouvé, points)
--
-- Les politiques RLS ci-dessous sont des politiques de DÉVELOPPEMENT : la clé
-- anon peut lire, créer et mettre à jour. En production, rattachez les écritures
-- à auth.uid() (Supabase Auth anonyme) ou passez par une Edge Function.
-- ════════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ─── Fonction utilitaire : mise à jour automatique de updated_at ─────────────
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ─── Salons ──────────────────────────────────────────────────────────────────
create table if not exists public.rooms (
  id                       uuid primary key default gen_random_uuid(),
  code                     text not null
                           check (code ~ '^(MR|LI)-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{3}$'),
  host_player_id           text not null check (char_length(host_player_id) between 1 and 64),
  host_nickname            text not null check (char_length(host_nickname) between 1 and 24),
  mode                     text not null default 'duel_1v1'
                           check (mode in ('duel_1v1', 'group_rotation')),
  -- Chrono d'une manche : 30, 60 ou 90 s. Contrainte plus bas.
  round_duration_sec       smallint not null default 60,
  status                   text not null default 'lobby'
                           check (status in ('lobby', 'playing', 'round_over', 'closed')),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  closed_at                timestamptz
);

-- Un code ne peut être utilisé que par un seul salon non fermé à la fois.
create unique index if not exists rooms_active_code_key
  on public.rooms (code)
  where status <> 'closed';

create index if not exists rooms_status_updated_idx
  on public.rooms (status, updated_at desc);

drop trigger if exists rooms_set_updated_at on public.rooms;
create trigger rooms_set_updated_at
  before update on public.rooms
  for each row execute function public.set_updated_at();

-- ─── Joueurs des salons ──────────────────────────────────────────────────────
create table if not exists public.room_players (
  id            uuid primary key default gen_random_uuid(),
  room_id       uuid not null references public.rooms (id) on delete cascade,
  player_id     text not null check (char_length(player_id) between 1 and 64),
  nickname      text not null check (char_length(nickname) between 1 and 24),
  is_host       boolean not null default false,
  is_bot        boolean not null default false,
  connected     boolean not null default true,
  total_points  integer not null default 0 check (total_points >= 0),
  joined_at     timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint room_players_room_player_key unique (room_id, player_id)
);

create index if not exists room_players_room_idx on public.room_players (room_id);
create index if not exists room_players_player_idx on public.room_players (player_id);

drop trigger if exists room_players_set_updated_at on public.room_players;
create trigger room_players_set_updated_at
  before update on public.room_players
  for each row execute function public.set_updated_at();

-- ─── Manches ─────────────────────────────────────────────────────────────────
create table if not exists public.game_rounds (
  id               uuid primary key default gen_random_uuid(),
  room_id          uuid not null references public.rooms (id) on delete cascade,
  round_key        text not null unique,
  round_number     integer not null check (round_number > 0),
  topic_id         text not null,
  topic_title      text not null,
  topic_pack_id    text not null
                   check (topic_pack_id in ('essentiels', 'pack_entre_potes', 'pack_culture_pop',
                                            'pack_piege_absolu', 'custom')),
  -- Fin de manche : found, passed, time_up, host_ended, abandoned. Contrainte plus bas.
  end_reason          text not null,
  word                text not null default '',
  giver_player_id     text not null default '',
  found_by_player_id  text,
  started_at       timestamptz not null,
  ended_at         timestamptz not null,
  duration_ms      integer not null check (duration_ms >= 0),
  result           jsonb not null default '{}'::jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint game_rounds_chronology check (ended_at >= started_at)
);

-- ─── Mise à niveau (idempotente) ─────────────────────────────────────────────
-- Les bases créées avec une version antérieure du jeu (« Les Interdits », puis « mot à placer »)
-- sont alignées sur le modèle actuel ; sur une base neuve, ces lignes ne changent rien.
alter table public.rooms add column if not exists round_duration_sec smallint not null default 60;
alter table public.rooms alter column round_duration_sec set default 60;
alter table public.rooms drop column if exists escalation_interval_sec;
alter table public.rooms drop column if exists max_words_per_player;
alter table public.rooms drop column if exists placer_goal;
alter table public.game_rounds add column if not exists word text not null default '';
alter table public.game_rounds add column if not exists giver_player_id text not null default '';
alter table public.game_rounds add column if not exists found_by_player_id text;
alter table public.game_rounds drop constraint if exists game_rounds_loser_consistency;
drop index if exists public.game_rounds_loser_idx;
alter table public.game_rounds drop column if exists loser_player_id;
alter table public.game_rounds drop column if exists trigger_word;
alter table public.game_rounds drop column if exists words_revealed;
alter table public.game_rounds drop column if exists placer_goal;

-- Contraintes recréées à chaque exécution. Les codes LI-XXX des anciens salons restent valides ;
-- « not valid » épargne les lignes historiques des versions précédentes (autres durées et fins de manche).
alter table public.rooms drop constraint if exists rooms_code_check;
alter table public.rooms add constraint rooms_code_check
  check (code ~ '^(MR|LI)-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{3}$');
alter table public.rooms drop constraint if exists rooms_placer_goal_check;
alter table public.rooms drop constraint if exists rooms_round_duration_sec_check;
alter table public.rooms add constraint rooms_round_duration_sec_check
  check (round_duration_sec in (30, 60, 90)) not valid;
alter table public.game_rounds drop constraint if exists game_rounds_end_reason_check;
alter table public.game_rounds add constraint game_rounds_end_reason_check
  check (end_reason in ('found', 'passed', 'time_up', 'host_ended', 'abandoned')) not valid;
alter table public.game_rounds drop constraint if exists game_rounds_found_consistency;
alter table public.game_rounds add constraint game_rounds_found_consistency
  check ((end_reason = 'found') = (found_by_player_id is not null)) not valid;

create index if not exists game_rounds_room_idx on public.game_rounds (room_id, round_number);

drop trigger if exists game_rounds_set_updated_at on public.game_rounds;
create trigger game_rounds_set_updated_at
  before update on public.game_rounds
  for each row execute function public.set_updated_at();

-- ─── Maintenance : libère les codes des salons abandonnés ────────────────────
-- Un hôte qui ferme brutalement l'app laisse son salon en statut actif.
-- Appel manuel ou planifié (pg_cron) : select public.close_stale_rooms(6);
create or replace function public.close_stale_rooms(max_age_hours integer default 6)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  closed_count integer;
begin
  update public.rooms
     set status = 'closed',
         closed_at = now()
   where status <> 'closed'
     and updated_at < now() - make_interval(hours => max_age_hours);
  get diagnostics closed_count = row_count;
  return closed_count;
end;
$$;

-- ─── Row Level Security (développement / test) ───────────────────────────────
alter table public.rooms        enable row level security;
alter table public.room_players enable row level security;
alter table public.game_rounds  enable row level security;

drop policy if exists "dev_rooms_select" on public.rooms;
create policy "dev_rooms_select" on public.rooms
  for select to anon, authenticated using (true);

drop policy if exists "dev_rooms_insert" on public.rooms;
create policy "dev_rooms_insert" on public.rooms
  for insert to anon, authenticated with check (status = 'lobby');

drop policy if exists "dev_rooms_update" on public.rooms;
create policy "dev_rooms_update" on public.rooms
  for update to anon, authenticated using (status <> 'closed') with check (true);

drop policy if exists "dev_room_players_select" on public.room_players;
create policy "dev_room_players_select" on public.room_players
  for select to anon, authenticated using (true);

drop policy if exists "dev_room_players_insert" on public.room_players;
create policy "dev_room_players_insert" on public.room_players
  for insert to anon, authenticated
  with check (exists (select 1 from public.rooms r where r.id = room_id and r.status <> 'closed'));

drop policy if exists "dev_room_players_update" on public.room_players;
create policy "dev_room_players_update" on public.room_players
  for update to anon, authenticated using (true) with check (true);

drop policy if exists "dev_game_rounds_select" on public.game_rounds;
create policy "dev_game_rounds_select" on public.game_rounds
  for select to anon, authenticated using (true);

drop policy if exists "dev_game_rounds_insert" on public.game_rounds;
create policy "dev_game_rounds_insert" on public.game_rounds
  for insert to anon, authenticated
  with check (exists (select 1 from public.rooms r where r.id = room_id and r.status <> 'closed'));

-- Aucune politique DELETE : seules les cascades (suppression d'un salon par le
-- service role) suppriment des lignes.

grant usage on schema public to anon, authenticated;
grant select, insert, update on public.rooms, public.room_players, public.game_rounds to anon, authenticated;
revoke execute on function public.close_stale_rooms(integer) from public, anon, authenticated;
