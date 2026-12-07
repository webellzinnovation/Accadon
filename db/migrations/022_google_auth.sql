-- Google sign-in: accounts can sign in with a verified Google identity
-- instead of a password. google_sub binds the stable Google account id;
-- password_hash becomes optional for Google-only accounts.
ALTER TABLE app_users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS google_sub TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS app_users_google_sub_key ON app_users(google_sub) WHERE google_sub IS NOT NULL;
