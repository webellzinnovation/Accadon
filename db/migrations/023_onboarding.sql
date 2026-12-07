-- Onboarding: Google-provisioned accounts pick Parent or Player on first
-- sign-in (role_pending); child profiles carry a date of birth for age
-- selection and age-group categories.
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS role_pending BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE player_profiles ADD COLUMN IF NOT EXISTS date_of_birth DATE;
