-- Matchday: per-game (set) scores, explicit result types, and entry seeds.
-- sets holds one row per game: [{"a":11,"b":9}, ...]. score_a/score_b stay the
-- games-won totals so standings and brackets keep working. result_type says how
-- the match ended: played (normal), walkover (opponent absent), retired
-- (opponent stopped mid-match, partial games may be stored). seeds are set by
-- the organizer on accepted entries and drive bracket placement at draw time.
ALTER TABLE tournament_matches ADD COLUMN IF NOT EXISTS sets JSONB;
ALTER TABLE tournament_matches ADD COLUMN IF NOT EXISTS result_type TEXT NOT NULL DEFAULT 'played';
ALTER TABLE tournament_matches ADD CONSTRAINT tournament_matches_result_type_check CHECK(result_type IN('played','walkover','retired'));
ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS seed INTEGER;
ALTER TABLE tournament_entries ADD CONSTRAINT tournament_entries_seed_check CHECK(seed IS NULL OR seed>=1);
CREATE UNIQUE INDEX IF NOT EXISTS tournament_entries_seed_unique ON tournament_entries(tournament_id,seed) WHERE seed IS NOT NULL;
