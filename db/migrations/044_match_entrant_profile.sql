-- A match names the entrant profile, not the account that paid.
-- A family entry stores the guardian as player_id and the child as profile_id,
-- so matches written before this point carry a guardian id where a child belongs.
UPDATE tournament_matches m SET player_a=e.profile_id
  FROM tournament_entries e
 WHERE m.player_a=e.player_id AND e.profile_id IS NOT NULL AND e.profile_id<>e.player_id
   AND e.tournament_id=(SELECT tournament_id FROM tournament_draws d WHERE d.id=m.draw_id);
UPDATE tournament_matches m SET player_b=e.profile_id
  FROM tournament_entries e
 WHERE m.player_b=e.player_id AND e.profile_id IS NOT NULL AND e.profile_id<>e.player_id
   AND e.tournament_id=(SELECT tournament_id FROM tournament_draws d WHERE d.id=m.draw_id);
UPDATE tournament_matches m SET winner_id=e.profile_id
  FROM tournament_entries e
 WHERE m.winner_id=e.player_id AND e.profile_id IS NOT NULL AND e.profile_id<>e.player_id
   AND e.tournament_id=(SELECT tournament_id FROM tournament_draws d WHERE d.id=m.draw_id);
