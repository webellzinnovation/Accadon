-- Tournament entry scope: open events take any entrant; club events are for the academy's own players.
ALTER TABLE tournaments ADD COLUMN entry_scope TEXT NOT NULL DEFAULT 'open';
ALTER TABLE tournaments ADD CONSTRAINT tournaments_entry_scope_check CHECK(entry_scope IN ('open','club'));
