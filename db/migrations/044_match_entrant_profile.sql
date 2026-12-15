-- Every entry must carry an entrant profile before a match can name one:
-- an account without a player profile gets one, and an entry that has no profile
-- is pointed at its account's profile. Both statements are idempotent.
INSERT INTO player_profiles(id,account_id,display_name)
SELECT gen_random_uuid(),u.id,u.display_name FROM app_users u
 WHERE u.id IN (SELECT player_id FROM tournament_entries)
   AND NOT EXISTS (SELECT 1 FROM player_profiles p WHERE p.account_id=u.id);
UPDATE tournament_entries e SET profile_id=p.id
  FROM player_profiles p
 WHERE e.profile_id IS NULL AND p.account_id=e.player_id;

-- A match names the entrant profile, not the account that paid.
-- A family entry stores the guardian as player_id and the child as profile_id,
-- so a match written before this point carries a guardian where a child belongs.
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT conname FROM pg_constraint
            WHERE conrelid='tournament_matches'::regclass AND contype='f'
              AND confrelid='app_users'::regclass LOOP
    EXECUTE format('ALTER TABLE tournament_matches DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

UPDATE tournament_matches m SET player_a=e.profile_id
  FROM tournament_entries e, tournament_draws d
 WHERE d.id=m.draw_id AND e.tournament_id=d.tournament_id
   AND m.player_a=e.player_id AND e.profile_id IS NOT NULL AND e.profile_id<>e.player_id;
UPDATE tournament_matches m SET player_b=e.profile_id
  FROM tournament_entries e, tournament_draws d
 WHERE d.id=m.draw_id AND e.tournament_id=d.tournament_id
   AND m.player_b=e.player_id AND e.profile_id IS NOT NULL AND e.profile_id<>e.player_id;
UPDATE tournament_matches m SET winner_id=e.profile_id
  FROM tournament_entries e, tournament_draws d
 WHERE d.id=m.draw_id AND e.tournament_id=d.tournament_id
   AND m.winner_id=e.player_id AND e.profile_id IS NOT NULL AND e.profile_id<>e.player_id;

ALTER TABLE tournament_matches ADD CONSTRAINT tournament_matches_player_a_fk FOREIGN KEY(player_a) REFERENCES player_profiles(id) ON DELETE SET NULL;
ALTER TABLE tournament_matches ADD CONSTRAINT tournament_matches_player_b_fk FOREIGN KEY(player_b) REFERENCES player_profiles(id) ON DELETE SET NULL;
ALTER TABLE tournament_matches ADD CONSTRAINT tournament_matches_winner_fk FOREIGN KEY(winner_id) REFERENCES player_profiles(id) ON DELETE SET NULL;
