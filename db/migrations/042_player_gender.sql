-- Gender is what turns an adult category into Mens or Womens, the way the
-- academy categories are named. It is optional: a profile without it keeps the
-- neutral Open category rather than guessing.
ALTER TABLE player_profiles ADD COLUMN gender TEXT CHECK (gender IS NULL OR gender IN ('male','female'));
