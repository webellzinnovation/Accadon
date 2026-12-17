-- State on a player profile. The match sheet shows each entrant with their
-- academy, city and state under the name; city comes from the academy, state is
-- the player's own field. Additive only: nullable-by-default text, no backfill,
-- and nothing existing is rewritten.
ALTER TABLE player_profiles ADD COLUMN IF NOT EXISTS state TEXT NOT NULL DEFAULT '';
