# Parent / player onboarding (Dec 7)

- Google sign-in provisions new accounts with `role_pending = true` (migration 023). Those users get a one-time role chooser: Parent/guardian or Player. POST /api/live/onboarding/role records the choice, creates the parent profile for parents, and refuses a second pick (409).
- Child profiles accept an optional date of birth (`player_profiles.date_of_birth`, future dates refused with 422). The parent workspace shows each child's age on overview cards.
- Account holders edit their own display name under "Your details" (PATCH /api/live/me), which also syncs the linked parent profile.
