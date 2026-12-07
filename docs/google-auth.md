# Google sign-in

Google sign-in uses plain Google OAuth / OpenID Connect. No Firebase, no
billing account, no card: a Google Cloud project with an OAuth 2.0 web client
is free. Users click the official "Sign in with Google" button (Google
Identity Services), the browser returns an ID token, and the server verifies
it against Google's JWKS before creating a session.

## Setup (one-time, manual)

1. Google Cloud Console -> create a project (no billing needed).
2. OAuth consent screen: app name, support email, external audience;
   default scopes (openid, email, profile) - no verification review needed
   while no sensitive scopes are requested.
3. Create an OAuth client ID of type Web application.
   Authorized JavaScript origins: the app origin (and http://localhost:5173
   for development).
4. Set GOOGLE_CLIENT_ID on the server. No client secret is used: the GSI
   button flow only needs the client id.
5. Without GOOGLE_CLIENT_ID the server reports google_client_id: null and
   the UI hides the button (email/password still works).

## Server

- `GET /api/live/auth/config` -> `{google_client_id}` (null when not configured).
- `POST /api/live/auth/google` {credential, portal}: verifies the ID token
  with `server/google-auth.ts` (RS256 against Google's JWKS, issuer,
  audience, expiry, verified email; JWKS cached one hour;
  GOOGLE_JWKS_URL overrides the JWKS source for tests).
- Account resolution: google_sub match, else email match (linked on first
  Google sign-in), else a new `player` account on the workspace portal only.
  New Google emails are refused on partner/superadmin portals with a generic
  message. Portal role gating matches the password login exactly.
- Migration 022_google_auth: `password_hash` becomes optional (Google-only
  accounts have no password), `google_sub` unique when present.

## UI

`src/GoogleButton.tsx` renders the official button on the workspace and
partner login cards (superadmin stays password-only by design). It hides
itself when Google sign-in is not configured, and shows an honest fallback
note if the GSI client cannot load.

## Tests

`tests/google-auth-api.test.ts` spins up a local JWKS server with a test RSA
key pair and signs real RS256 tokens: link-by-email, provisioning, portal
gating, and refusal of forged, wrong-audience, expired, unverified and
wrong-issuer tokens. `tests/google-auth-visual.ts` checks both login cards
at desktop and mobile widths.

## Deliberately deferred

- Parent vs Player chooser after first Google sign-in (slice A3: today new
  Google users become `player`).
- Google sign-in does not replace staff passwords yet; academy staff accounts
  are still issued by administrators.
