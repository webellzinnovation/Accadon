-- Venues and their courts as records, and the table count that comes in from
-- the academy. A venue belongs to one tournament; a court belongs to one venue
-- and carries the kind of playing surface the sport uses (table, court, pitch,
-- ground). The tournament keeps its own table count so an event can run on a
-- different number of tables than the academy owns.
CREATE TABLE IF NOT EXISTS tournament_venues(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(trim(name))>0 AND length(name)<=120),
  address TEXT NOT NULL DEFAULT '' CHECK(length(address)<=300),
  position INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournament_venues_tournament ON tournament_venues(tournament_id, position);

CREATE TABLE IF NOT EXISTS venue_courts(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES tournament_venues(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK(length(trim(name))>0 AND length(name)<=60),
  kind TEXT NOT NULL DEFAULT 'table' CHECK(kind IN('table','court','pitch','ground')),
  position INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS venue_courts_venue ON venue_courts(venue_id, position);

ALTER TABLE academies ADD COLUMN IF NOT EXISTS table_count INTEGER NOT NULL DEFAULT 0 CHECK(table_count>=0 AND table_count<=200);
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS table_count INTEGER NOT NULL DEFAULT 0 CHECK(table_count>=0 AND table_count<=200);
