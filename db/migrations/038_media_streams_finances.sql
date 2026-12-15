-- Gallery, streams and finances: the three records the tournament workspace
-- promised. Media belong to an event (and optionally to one court); a stream is
-- a link with a state; a finance entry is money owed, received or paid out
-- against an entry fee or a prize.
CREATE TABLE IF NOT EXISTS tournament_media(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  url TEXT NOT NULL DEFAULT '',
  image TEXT CHECK(image IS NULL OR length(image)<=700000),
  caption TEXT NOT NULL DEFAULT '' CHECK(length(caption)<=200),
  venue_court_id UUID REFERENCES venue_courts(id) ON DELETE SET NULL,
  published BOOLEAN NOT NULL DEFAULT true,
  position INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournament_media_tournament ON tournament_media(tournament_id,position);

CREATE TABLE IF NOT EXISTS tournament_streams(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT '' CHECK(length(label)<=120),
  url TEXT NOT NULL CHECK(length(url)>0 AND length(url)<=500),
  venue_court_id UUID REFERENCES venue_courts(id) ON DELETE SET NULL,
  state TEXT NOT NULL DEFAULT 'offline' CHECK(state IN('live','upcoming','offline')),
  position INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournament_streams_tournament ON tournament_streams(tournament_id,position);

CREATE TABLE IF NOT EXISTS tournament_finances(
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  entry_id UUID REFERENCES tournament_entries(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK(kind IN('entry_fee','prize_payout','other')),
  label TEXT NOT NULL DEFAULT '' CHECK(length(label)<=160),
  amount_paise INTEGER NOT NULL CHECK(amount_paise>=0),
  status TEXT NOT NULL DEFAULT 'due' CHECK(status IN('due','paid','waived')),
  method TEXT NOT NULL DEFAULT '' CHECK(length(method)<=40),
  reference TEXT NOT NULL DEFAULT '' CHECK(length(reference)<=120),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tournament_finances_tournament ON tournament_finances(tournament_id,kind,status);
