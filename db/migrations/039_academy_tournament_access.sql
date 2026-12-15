-- Platform control over who may run tournaments. The organiser side stays free,
-- but a superadmin can switch tournament running off for one academy.
ALTER TABLE academies ADD COLUMN IF NOT EXISTS tournaments_enabled BOOLEAN NOT NULL DEFAULT true;
