-- Match scheduling: a fixture can carry a start time and a court or table label.
ALTER TABLE tournament_matches ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ;
ALTER TABLE tournament_matches ADD COLUMN IF NOT EXISTS court TEXT NOT NULL DEFAULT '';
