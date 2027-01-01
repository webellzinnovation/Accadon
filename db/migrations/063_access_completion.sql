-- Combined roles, academy announcements and private per-match notes.
alter table app_users add column if not exists additional_roles text[] not null default '{}';
create table if not exists academy_announcements(
  id uuid primary key,
  academy_id uuid not null references academies(id) on delete cascade,
  author_id uuid not null references app_users(id),
  title text not null check(length(trim(title)) between 2 and 140),
  body text not null default '' check(length(body)<=4000),
  audience text not null default 'academy' check(audience in ('academy','players','parents','coaches')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists academy_announcements_academy_idx on academy_announcements(academy_id,created_at desc);
create table if not exists match_private_notes(
  id uuid primary key,
  match_id uuid not null references tournament_matches(id) on delete cascade,
  profile_id uuid not null references player_profiles(id) on delete cascade,
  author_id uuid not null references app_users(id),
  strengths text not null default '' check(length(strengths)<=2000),
  weaknesses text not null default '' check(length(weaknesses)<=2000),
  opponent_strengths text not null default '' check(length(opponent_strengths)<=2000),
  opponent_weaknesses text not null default '' check(length(opponent_weaknesses)<=2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(match_id,profile_id,author_id)
);
create index if not exists match_private_notes_profile_idx on match_private_notes(profile_id,created_at desc);

alter table tournament_entries drop constraint if exists tournament_entries_entry_source_check;
alter table tournament_entries add constraint tournament_entries_entry_source_check check (entry_source in ('self','academy','manual','invite'));

alter table tournament_matches add column if not exists toss_winner_id uuid references player_profiles(id);
alter table tournament_matches add column if not exists side_a text;
alter table tournament_matches add column if not exists first_server_id uuid references player_profiles(id);
alter table tournament_matches add column if not exists started_at timestamptz;
