-- Per-category draws. A draw can now belong to one category; a NULL category is the
-- whole-event draw used before categories had their own formats. One active draw per
-- (tournament, category). Additive and nullable: existing draws keep category_id NULL.
ALTER TABLE tournament_draws ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES tournament_categories(id) ON DELETE CASCADE;
DROP INDEX IF EXISTS tournament_draws_one_active;
CREATE UNIQUE INDEX IF NOT EXISTS tournament_draws_one_active_cat ON tournament_draws(tournament_id, COALESCE(category_id,'00000000-0000-0000-0000-000000000000'::uuid)) WHERE status='active';
