-- Assessments v2: one generic multi-sport skill framework + per-skill badge
-- entries (EliteSpin port: DailySkillAssessment / SkillDefinition /
-- SkillBadgeLevel, generalized from table tennis to any sport).

CREATE TABLE IF NOT EXISTS skill_definitions (
  id text PRIMARY KEY,
  level text NOT NULL CHECK (level IN ('beginner','intermediate','advanced')),
  code text NOT NULL,
  label text NOT NULL,
  position int NOT NULL DEFAULT 0,
  UNIQUE (level, code)
);

INSERT INTO skill_definitions (id, level, code, label, position) VALUES
  ('sk-b01','beginner','B01','Stance and balance',1),
  ('sk-b02','beginner','B02','Basic movement',2),
  ('sk-b03','beginner','B03','Core technique',3),
  ('sk-b04','beginner','B04','Control and coordination',4),
  ('sk-b05','beginner','B05','Simple game play',5),
  ('sk-b06','beginner','B06','Rules and sportsmanship',6),
  ('sk-i01','intermediate','I01','Consistent technique',1),
  ('sk-i02','intermediate','I02','Footwork patterns',2),
  ('sk-i03','intermediate','I03','Applying skills in play',3),
  ('sk-i04','intermediate','I04','Tactical awareness',4),
  ('sk-i05','intermediate','I05','Fitness and endurance',5),
  ('sk-i06','intermediate','I06','Team communication',6),
  ('sk-a01','advanced','A01','Advanced technique under pressure',1),
  ('sk-a02','advanced','A02','Speed and agility',2),
  ('sk-a03','advanced','A03','Strategy and decision making',3),
  ('sk-a04','advanced','A04','Consistency against opponents',4),
  ('sk-a05','advanced','A05','Match temperament',5),
  ('sk-a06','advanced','A06','Leadership',6)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE assessments ADD COLUMN IF NOT EXISTS slot text NOT NULL DEFAULT 'evening';
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS overall_level text CHECK (overall_level IN ('needs_work','developing','competent','advanced','pro') OR overall_level IS NULL);
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS week_key text;

-- One v2 skill assessment per player per session slot.
CREATE UNIQUE INDEX IF NOT EXISTS assessments_v2_session_uq
  ON assessments (academy_id, profile_id, assessed_on, slot);

CREATE TABLE IF NOT EXISTS assessment_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id uuid NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  skill_id text NOT NULL REFERENCES skill_definitions(id),
  level text NOT NULL CHECK (level IN ('needs_work','developing','competent','advanced','pro')),
  UNIQUE (assessment_id, skill_id)
);

CREATE INDEX IF NOT EXISTS assessment_entries_assessment ON assessment_entries (assessment_id);
CREATE INDEX IF NOT EXISTS assessments_v2_date ON assessments (academy_id, assessed_on);
