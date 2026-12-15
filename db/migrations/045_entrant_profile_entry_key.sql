-- The entry's uniqueness follows the entrant, not the payer.
-- A guardian may enter two children in the same event: they share player_id but
-- have different profile_id, so the key is on the entrant profile.
DROP INDEX IF EXISTS tournament_entries_player_category_unique;
CREATE UNIQUE INDEX IF NOT EXISTS tournament_entries_entrant_category_unique
  ON tournament_entries(tournament_id, COALESCE(profile_id, player_id), COALESCE(category_id,'00000000-0000-0000-0000-000000000000'::uuid));
