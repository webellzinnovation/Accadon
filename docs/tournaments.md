# Tournaments

How tournaments work in Accadon: the data model, creation flow, registration,
draws and scoring. Updated per slice; this file is the source of truth for
what exists and what is still planned.

## Data model (migration 021_creation)

- `tournament_series` — a named ranking series that groups tournaments
  (academy_id nullable, owner_id, name, sport, ranking_standard text,
  points jsonb ladder). Scoped per owner / academy; a tournament can attach
  to one series.
- `tournaments` — extended with `ends_on`, `registration_opens`,
  `registration_closes`, `series_id`, `description`. Date sanity is enforced
  server-side: end on/after start; registration window ordered and inside the
  event window when both are set.
- `tournament_categories` — per-tournament entry categories:
  - `event_type`: singles | doubles | team (chosen FIRST in the creation
    form; every category in one event shares it)
  - `kind`: age | open | mens | womens | corporate | veterans | team
  - `label`, `min_age`/`max_age` (age kind), `gender` (male/female/mixed),
    `fee_paise` (0 = inherit the event fee), `max_entries` (null = uncapped)
- `tournament_entries` — extended with `category_id`, `partner_player_id`,
  `partner_name`, `team_name`. Doubles entries require a partner name; team
  entries require a team name.

## Creation flow (workspace)

`src/TournamentForm.tsx`, used by LiveWorkspace for both create and edit:

1. **Event type** — Singles / Doubles / Team chips, first section.
2. **Event basics** — name, academy (non-organizers), sport, format, status,
   start/end dates, venue, description (shown on the public page).
3. **Registration** — opens/closes dates, event-level fee, entry scope
   (open/in-club). Blank dates = registration open while published.
4. **Categories** — up to 12 rows: label, kind, gender, ages (age kind),
   fee override, entry cap. Empty = one open event for everyone.
   Categories lock once a player has entered one (server rejects edits with
   409) — the form still shows them on edit so they can be reviewed.
5. **Series** — attach to an existing series or create a new one inline
   (created first, then linked on save).

Formats available: round robin, single elimination, groups + elimination.
Listed but not yet generating draws: double elimination, swiss,
league + playoffs (planned slices B–D).

## Registration flow (player / family)

- Tournament without categories: confirm dialog, POST /entries.
- Tournament with categories: an AppDialog opens listing categories with fee
  and cap; doubles asks for the partner's full name, team asks for a team
  name. Category fee overrides the event fee for the test-mode payment order.
- Server enforces: registration window (422 outside), category required when
  the event has categories, entry cap per category, published status.
- Family accounts pick the child profile first, then the same category dialog.

## Public page (/t/:id)

Shows the date range (start - end), description, a registration status line
(open + closing date, or opens-on / closed), and category cards with event
type, age band, spots and fee. No countdown, banner or prize fields —
deliberately left out (offered as optional later).

## Registration link (A4)

- The organizer record has "Public page ↗" and "Copy public link"; that URL
  is the registration link to share.
- While registration is open the public page shows a "Register now" button
  that points to `#/app?register=<tournament id>`.
- A signed-out visitor lands on the normal sign-in (Google or password),
  picks Parent or Player on first use, and the register dialog opens on its
  own with the category picker. No-category events use the confirm dialog.
- Players register themselves; parents pick the child in the dialog (or use
  the child context picker in the parent workspace). Choosing "Player" at
  onboarding now creates the player profile automatically, so a brand-new
  account can register immediately.
- Parent accounts use the same `/api/live/entries` route as players and
  families now (role added), so window, cap, category and scope checks are
  identical on every path. The older `/api/live/parent/entries` route stays
  for withdrawals and backward compatibility.

## API summary

- `POST/PUT /api/live/tournaments[/:id]` — full tournament payload incl.
  `categories[]`; PUT replaces categories unless locked by entries.
- `GET /api/live/tournaments/:id/categories` — categories with entry counts.
- `POST/GET /api/live/series` — create / list visible series.
- `POST /api/live/entries` — `category_id`, `partner_name`, `team_name`.
- `GET /api/live/public/tournaments/:id` — public payload incl. categories.

## Decisions and limits (as of this slice)

- Draws remain per-tournament, not per-category (categories are registration
  and metadata; per-category draws are a later slice).
- Group count for groups + elimination is set via API only (default 2).
- Team rosters arrive with the team-format slice (Davis Cup style, slice C).
- Doubles partner is captured as a name now; `partner_player_id` exists for
  linking to a registered account later.
- Tests: `tests/creation-api.test.ts` (5 API tests), `tests/creation-visual.ts`
  (form + public page at 1440 and 390).

## Category types, names, formats and prizes (Dec 7)

- Category Type lists each age band (Under 9/11/13/15/17/19), a custom age band, and Open, Men's, Women's, Corporate, Veterans (plus Team for team events). Picking an age band sets the maximum age automatically; a custom band exposes min/max inputs.
- Category names are generated from Type + Gender + event type (e.g. "Under 15 Boys Doubles") and shown read-only. There is no manual label field.
- Each category can carry its own format (migration 024). Blank means the tournament format applies. A tournament-wide draw is refused (422) while any category has its own format; per-category draws arrive with the format-config slice.
- Prizes (migration 025): per category and per event, up to 8 each. Positions winner/runner-up/semi-finalist/quarter-finalist/participation/other; kinds cup, medal, cash, other. Cash needs an amount in paise; cup and medal can carry an image (PNG/JPEG/WebP data URL, max 400 KB); "other" needs a short description. Prizes are listed by GET /tournaments/:id/categories (categories[].prizes, tournament_prizes) and shown on the public tournament page (event prizes above the category cards, category prizes inside each card).
