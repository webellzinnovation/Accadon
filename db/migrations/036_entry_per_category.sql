-- A player may enter more than one category of the same event (his model has
-- two categories per player). The old rule allowed exactly one entry per player
-- per tournament; the new one allows one entry per player per category, with the
-- per-event limit (tournaments.entry_limit_per_player) deciding how many.
-- Keyed on player_id, which every entry has, and coalescing the category so an
-- entry without one still counts as its own slot.
ALTER TABLE tournament_entries DROP CONSTRAINT IF EXISTS tournament_entries_profile_unique;
DROP INDEX IF EXISTS tournament_entries_profile_category_unique;
CREATE UNIQUE INDEX IF NOT EXISTS tournament_entries_player_category_unique
  ON tournament_entries(tournament_id, player_id, COALESCE(category_id,'00000000-0000-0000-0000-000000000000'::uuid));
