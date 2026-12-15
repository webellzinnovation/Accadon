-- A player can be paused (away, injured, on holiday) without losing their
-- membership, package or history. One state per player: paused_at set means
-- paused, NULL means active. Resume clears it.
ALTER TABLE academy_memberships ADD COLUMN paused_at TIMESTAMPTZ;
