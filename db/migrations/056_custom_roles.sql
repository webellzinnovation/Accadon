-- An academy can define its own staff roles, each limited to a list of feature
-- categories, and put an account in one. The list is enforced on the server as
-- well as hidden in the navigation.
create table if not exists academy_roles(
  id uuid primary key default gen_random_uuid(),
  academy_id uuid not null references academies(id) on delete cascade,
  name text not null check(length(trim(name)) between 2 and 60),
  features text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique(academy_id, name)
);
alter table app_users add column if not exists academy_role_id uuid references academy_roles(id) on delete set null;
