-- A full category takes a waitlisted entry, but the status check predates that
-- and refused the value, so every waitlist write failed. The list is widened to
-- match what the code records.
alter table tournament_entries drop constraint if exists tournament_entries_status_check;
alter table tournament_entries add constraint tournament_entries_status_check
  check (status in ('submitted','accepted','rejected','withdrawn','waitlisted'));
