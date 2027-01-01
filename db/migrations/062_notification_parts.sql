-- A notification carries its parts, so the client composes the line instead of receiving one
-- concatenated sentence. All nullable: an older row or a caller that passes nothing still works,
-- and the client falls back to the composed body text.
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS actor_name text;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS subject text;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS event_at timestamptz;
