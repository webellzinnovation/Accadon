ALTER TABLE tournament_categories ADD COLUMN IF NOT EXISTS format TEXT;
ALTER TABLE tournament_categories ADD CONSTRAINT tournament_categories_format_check CHECK(format IS NULL OR format IN('round_robin','single_elimination','groups_elimination','double_elimination','swiss','league_playoffs'));
