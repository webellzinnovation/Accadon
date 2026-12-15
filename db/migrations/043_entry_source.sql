-- Who entered this player: the player (or their parent) themselves, or the academy
-- on their behalf. Additive only; every existing row was a self entry.
ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS entry_source TEXT NOT NULL DEFAULT 'self';
ALTER TABLE tournament_entries DROP CONSTRAINT IF EXISTS tournament_entries_entry_source_check;
ALTER TABLE tournament_entries ADD CONSTRAINT tournament_entries_entry_source_check CHECK (entry_source IN ('self','academy','organizer'));
CREATE INDEX IF NOT EXISTS tournament_entries_source_idx ON tournament_entries (tournament_id, entry_source);
