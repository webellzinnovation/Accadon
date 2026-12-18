-- A venue an organiser adds themselves, with the location taken from a pasted
-- map link. It belongs to that organiser: nobody else sees it in their list.
create table if not exists organiser_venues(
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references app_users(id) on delete cascade,
  name text not null check(length(trim(name)) between 2 and 120),
  city text not null default '',
  state text not null default '',
  address text not null default '',
  latitude double precision,
  longitude double precision,
  map_link text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists organiser_venues_owner on organiser_venues(owner_id);
