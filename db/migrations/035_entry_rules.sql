-- Registration rules an organiser can set per event, enforced where the entry is
-- created rather than only displayed: whether entries are accepted on arrival,
-- and how many categories one player may enter (0 means no limit).
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS auto_accept BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS entry_limit_per_player INTEGER NOT NULL DEFAULT 0 CHECK(entry_limit_per_player>=0 AND entry_limit_per_player<=20);
