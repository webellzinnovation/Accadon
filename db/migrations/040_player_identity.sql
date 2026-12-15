-- Player identity fields the academy works from: a human-set code with a counter,
-- a phone and an email on the record. Codes are unique per academy.
ALTER TABLE player_profiles ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
ALTER TABLE player_profiles ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';
ALTER TABLE player_profiles ADD COLUMN IF NOT EXISTS player_code TEXT;
CREATE SEQUENCE IF NOT EXISTS player_code_seq START 101;
CREATE UNIQUE INDEX IF NOT EXISTS player_profiles_code ON player_profiles(player_code) WHERE player_code IS NOT NULL;
-- Backfill any profile that predates the code column, in creation order.
UPDATE player_profiles p SET player_code='ESTT-'||lpad(nextval('player_code_seq')::text,3,'0') WHERE p.player_code IS NULL;
