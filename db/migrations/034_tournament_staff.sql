-- Tournament staff: co-organisers who help run an event, and umpires who are
-- responsible for the scores at one table. A staff row grants a person the
-- event's operating rights without changing their account role, so a player can
-- umpire a table and an academy admin can co-organise an event that is not
-- theirs. court_id NULL means "every table at this event".
CREATE TABLE IF NOT EXISTS tournament_staff(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN('co_organiser','umpire')),
  court_id UUID REFERENCES venue_courts(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tournament_id,user_id,role,court_id)
);
CREATE INDEX IF NOT EXISTS tournament_staff_tournament ON tournament_staff(tournament_id,role);
CREATE INDEX IF NOT EXISTS tournament_staff_user ON tournament_staff(user_id);
