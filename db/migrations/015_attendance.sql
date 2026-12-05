-- Attendance: per-batch session registers, ported from EliteSpin's attendance model
-- (date + morning/evening slot, present/absent/excused/rescheduled) into the
-- multi-tenant schema. Marks key on batch + date + slot + player profile.
CREATE TABLE attendance_records (
  id UUID PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id),
  batch_id UUID NOT NULL REFERENCES batches(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  slot TEXT NOT NULL CHECK(slot IN ('morning','evening')),
  profile_id UUID NOT NULL REFERENCES player_profiles(id),
  status TEXT NOT NULL CHECK(status IN ('present','absent','excused','rescheduled')),
  note TEXT NOT NULL DEFAULT '',
  marked_by UUID NOT NULL REFERENCES app_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(batch_id,session_date,slot,profile_id)
);
CREATE INDEX attendance_academy_date ON attendance_records(academy_id,session_date DESC);
CREATE INDEX attendance_profile ON attendance_records(profile_id,session_date DESC);
