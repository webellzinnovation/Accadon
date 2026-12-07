CREATE TABLE IF NOT EXISTS tournament_prizes(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  category_id UUID REFERENCES tournament_categories(id) ON DELETE CASCADE,
  position TEXT NOT NULL CHECK(position IN('winner','runner_up','semi_finalist','quarter_finalist','participation','other')),
  kind TEXT NOT NULL CHECK(kind IN('cup','medal','cash','other')),
  amount_paise INTEGER CHECK(amount_paise IS NULL OR amount_paise>=0),
  image_data TEXT CHECK(image_data IS NULL OR length(image_data)<=600000),
  note TEXT NOT NULL DEFAULT '',
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournament_prizes_t_idx ON tournament_prizes(tournament_id);
