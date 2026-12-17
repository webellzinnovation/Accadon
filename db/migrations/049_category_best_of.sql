-- The length of a match is the organiser's call per category: the ITTF profile
-- leaves it to them by round, so the product stores it rather than assuming one.
-- Null means the organiser has not set a length and the sheet states none.
ALTER TABLE tournament_categories ADD COLUMN IF NOT EXISTS best_of INTEGER
  CHECK(best_of IS NULL OR (best_of >= 1 AND best_of <= 9 AND best_of % 2 = 1));

-- The five seeded events were played to two games by their winner in every
-- completed match, and no match anywhere has a player on three or more games:
-- 1195 completed matches, the winner on exactly 2 games in 1194 of them, one
-- row with no games recorded at all (Under-19 final, score 11-8 with its sets
-- empty), maximum 2. That is best of three, so the length those matches were
-- played under is recorded here rather than left blank. Anything else is null.
UPDATE tournament_categories SET best_of=3
 WHERE best_of IS NULL
   AND tournament_id IN (
     '9438db62-2abd-4f08-abc4-fabaed3537b8',
     '37733773-963d-4f52-99dc-29bcb0cea005',
     '0991b00c-7266-4181-9b6b-1f416bf2af77',
     '929765ed-9cd8-49e0-84c8-9251227d9338',
     '96f975e9-f0bf-4121-874e-428876d3e164');
