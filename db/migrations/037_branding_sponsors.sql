-- Event branding and sponsors: the colours and logo an organiser puts on this
-- event's public page, and the sponsors they show there.
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS brand_primary TEXT NOT NULL DEFAULT '' CHECK(length(brand_primary)<=9);
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS brand_accent TEXT NOT NULL DEFAULT '' CHECK(length(brand_accent)<=9);
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS brand_logo TEXT CHECK(brand_logo IS NULL OR length(brand_logo)<=400000);

CREATE TABLE IF NOT EXISTS tournament_sponsors(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(trim(name))>0 AND length(name)<=120),
  url TEXT NOT NULL DEFAULT '' CHECK(length(url)<=300),
  logo TEXT CHECK(logo IS NULL OR length(logo)<=400000),
  placement TEXT NOT NULL DEFAULT 'footer' CHECK(placement IN('header','footer','court')),
  position INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournament_sponsors_tournament ON tournament_sponsors(tournament_id,position);
