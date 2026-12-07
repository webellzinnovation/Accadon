-- Academy approval gate. Existing academies stay approved; new self-registrations start pending.
ALTER TABLE academies ADD COLUMN IF NOT EXISTS approval_status TEXT NOT NULL DEFAULT 'approved' CHECK(approval_status IN ('pending','approved','rejected'));
