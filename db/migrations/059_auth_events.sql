-- Sign-in history. audit_events needs an actor and an entity, which a failed
-- sign-in has neither of, so authentication gets its own record. The first
-- question after any exposure is "was this account used by someone else", and
-- without this table it cannot be answered at all.
create table if not exists auth_events(
  id uuid primary key default gen_random_uuid(),
  action text not null,
  email text,
  user_id uuid references app_users(id) on delete set null,
  ip text,
  user_agent text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists auth_events_created_idx on auth_events(created_at desc);
create index if not exists auth_events_email_idx on auth_events(lower(email));
