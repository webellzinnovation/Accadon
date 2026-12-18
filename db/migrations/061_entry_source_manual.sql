-- A walk-in is entered by the organiser at the desk, which is a third source
-- beside a player entering themselves and an academy entering on their behalf.
alter table tournament_entries drop constraint if exists tournament_entries_entry_source_check;
alter table tournament_entries add constraint tournament_entries_entry_source_check
  check (entry_source in ('self','academy','manual'));
