-- Member IDs are an academy's own choice. Accadon shows none by default: the
-- academy switches them on for itself and sets its own prefix, and the prefix
-- follows the person's role (PL player, CL coach) rather than naming any one
-- academy. Existing stored codes are left exactly as they are; they simply stop
-- being displayed until an academy turns IDs on.
ALTER TABLE academies ADD COLUMN IF NOT EXISTS member_ids_enabled BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE academies ADD COLUMN IF NOT EXISTS member_id_prefix TEXT NOT NULL DEFAULT '';
