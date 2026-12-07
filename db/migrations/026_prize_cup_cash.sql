ALTER TABLE tournament_prizes DROP CONSTRAINT IF EXISTS tournament_prizes_kind_check;
ALTER TABLE tournament_prizes ADD CONSTRAINT tournament_prizes_kind_check CHECK(kind IN('cup','medal','cash','cup_cash','cup_medal','other'));
