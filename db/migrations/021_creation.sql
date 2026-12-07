-- Tournament creation, stage 2: series (ranking groups), registration window,
-- and per-tournament categories (age, open, team, ...) with their own fees and caps.
CREATE TABLE IF NOT EXISTS tournament_series(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academy_id UUID REFERENCES academies(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES app_users(id),
  name TEXT NOT NULL,
  sport TEXT NOT NULL,
  ranking_standard TEXT NOT NULL DEFAULT '',
  points JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournament_series_owner_idx ON tournament_series(owner_id);
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS ends_on DATE;
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS registration_opens DATE;
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS registration_closes DATE;
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS series_id UUID REFERENCES tournament_series(id) ON DELETE SET NULL;
CREATE TABLE IF NOT EXISTS tournament_categories(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL DEFAULT 'singles' CHECK(event_type IN('singles','doubles','team')),
  kind TEXT NOT NULL CHECK(kind IN('age','open','mens','womens','corporate','veterans','team')),
  label TEXT NOT NULL,
  min_age INTEGER CHECK(min_age IS NULL OR min_age>=0),
  max_age INTEGER CHECK(max_age IS NULL OR max_age>=0),
  gender TEXT CHECK(gender IS NULL OR gender IN('male','female','mixed')),
  fee_paise INTEGER NOT NULL DEFAULT 0 CHECK(fee_paise>=0),
  max_entries INTEGER CHECK(max_entries IS NULL OR max_entries>=2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournament_categories_t_idx ON tournament_categories(tournament_id);
ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES tournament_categories(id) ON DELETE SET NULL;
ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS partner_player_id UUID REFERENCES app_users(id);
ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS partner_name TEXT;
ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS team_name TEXT;
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
