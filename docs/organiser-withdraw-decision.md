# Should an organiser be able to withdraw an entry?

Status: **decision needed from the product owner.** Written 19 Dec 2026. Not built.

## What happens today

An entry has four live states: submitted, accepted, rejected, withdrawn. The rules as
the server enforces them now:

- A player, or a family account acting for their child, may **withdraw** their own entry.
- An organiser may **accept** or **reject** an entry, and may set a seed.
- An organiser may **not** withdraw an entry. The server answers "Only the player or
  family can withdraw an entry." - even for the organiser who owns the event.

## Why it came up

A withdrawal or a rejection frees a place, and the first waitlisted entry in that
category is promoted automatically. Rejection is the organiser's only lever, so an
organiser who wants to release a place has to reject someone who did not do anything
wrong. That reads badly on the player's record: "rejected" and "withdrawn" are shown
to the player and to their family, and they mean different things.

## The decision, in plain terms

Who holds authority over an entry after it has been accepted?

1. **The player only.** The organiser rejects if they must, and the player's record
   says rejected. Nothing to build.
2. **The player, and the organiser on the player's behalf.** The organiser can withdraw
   an entry, and the entry records who withdrew it - player or organiser - so the record
   is honest and the player can see that the organiser ended it. This needs:
   - a `withdrawn_by` column on `tournament_entries` (uuid, nullable, the account that
     withdrew it), or reuse of an audit row keyed to the entry;
   - the withdraw branch in `PATCH /entries/:id` extended to the organiser, scoped to
     events they own, with the same promotion of the first waitlisted entry;
   - the entry card to show "Withdrawn by the organiser" instead of "Withdrawn";
   - a confirmation dialog naming the player and the consequence, and a notification to
     the player and their family when the organiser does it;
   - a test: organiser withdraws an accepted entry, the place is freed, the first
     waitlisted player is promoted, and both players are notified.

   Estimate: small - one column, one branch, one label, one dialog, one notification,
   one test. The risk is not the code, it is the precedent: once an organiser can end
   an entry, every dispute about a place has an organiser-shaped answer.

3. **Organiser withdraws only before the draw is published.** Same as 2, with a guard:
   once a draw exists for that category, only the player can withdraw, because removing
   a drawn player changes everyone else's fixtures. This is the cautious version and my
   recommendation if the answer is "yes, but not silently".

## What I would not do without being told

Silently allowing the organiser to withdraw is the one option to avoid: the player would
see an entry vanish with no name against it.
