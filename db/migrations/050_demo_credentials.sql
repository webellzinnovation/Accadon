-- Demo-only. The sign-in page shows each seeded demo account's password in the
-- open, so the server needs the plaintext to hand to the page. Nothing here is
-- committed to the repository and no external secret is needed: on first use
-- the server generates one password per demo address, stores it here, and sets
-- the account to it. The table holds demo accounts only.
create table if not exists demo_credentials(
  email text primary key,
  password text not null,
  created_at timestamptz not null default now()
);
