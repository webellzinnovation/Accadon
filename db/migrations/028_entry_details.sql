-- Registration form details captured with an entry. Additive and nullable: existing entries keep NULLs.
ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS date_of_birth DATE;
ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS contact_phone TEXT;
ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS club_name TEXT;
ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS guardian_name TEXT;
ALTER TABLE tournament_entries ADD COLUMN IF NOT EXISTS guardian_phone TEXT;
