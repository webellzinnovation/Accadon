-- Groups + elimination: group stage matches carry a group label; the draw
-- remembers how many groups it was built with. Knockout matches keep NULL.
ALTER TABLE tournament_matches ADD COLUMN IF NOT EXISTS group_label TEXT;
ALTER TABLE tournament_draws ADD COLUMN IF NOT EXISTS group_count INTEGER;
