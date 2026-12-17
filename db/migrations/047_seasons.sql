-- Seasons: a ranking series that holds several tournaments.
-- Additive only: no existing tournament, category, entry, draw or match row is
-- rewritten, and every new column is nullable or defaulted.
ALTER TABLE tournament_series ADD COLUMN IF NOT EXISTS starts_on DATE;
ALTER TABLE tournament_series ADD COLUMN IF NOT EXISTS ends_on DATE;
ALTER TABLE tournament_series ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE tournament_series ADD COLUMN IF NOT EXISTS championship_tournament_id UUID REFERENCES tournaments(id) ON DELETE SET NULL;

-- The categories a season runs. Two families: age (under 9 ... veterans, boys,
-- girls) and level (beginner ... professional). A season ranking is per category.
CREATE TABLE IF NOT EXISTS series_categories(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id UUID NOT NULL REFERENCES tournament_series(id) ON DELETE CASCADE,
  family TEXT NOT NULL CHECK(family IN ('age','level')),
  kind TEXT NOT NULL CHECK(kind IN ('age','open','mens','womens','veterans','boys','girls','level')),
  level TEXT CHECK(level IS NULL OR level IN ('beginner','intermediate','advanced','professional')),
  label TEXT NOT NULL,
  gender TEXT CHECK(gender IS NULL OR gender IN ('male','female','mixed')),
  min_age INTEGER CHECK(min_age IS NULL OR min_age>=0),
  max_age INTEGER CHECK(max_age IS NULL OR max_age>=0),
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS series_categories_label_unique ON series_categories(series_id,label);
CREATE INDEX IF NOT EXISTS series_categories_series_idx ON series_categories(series_id);

-- The points table the season ranks by. One row per finishing position.
CREATE TABLE IF NOT EXISTS series_points(
  series_id UUID NOT NULL REFERENCES tournament_series(id) ON DELETE CASCADE,
  position TEXT NOT NULL CHECK(position IN ('winner','runner_up','semi_finalist','quarter_finalist','participation')),
  points INTEGER NOT NULL CHECK(points>=0 AND points<=100000),
  PRIMARY KEY(series_id,position)
);

-- A tournament category can belong to one of its season's categories, which is
-- what the ranking aggregates on. Both columns are nullable, so tournaments
-- outside a season are untouched.
ALTER TABLE tournament_categories ADD COLUMN IF NOT EXISTS level TEXT CHECK(level IS NULL OR level IN ('beginner','intermediate','advanced','professional'));
ALTER TABLE tournament_categories ADD COLUMN IF NOT EXISTS series_category_id UUID REFERENCES series_categories(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS tournament_categories_series_cat_idx ON tournament_categories(series_category_id);
