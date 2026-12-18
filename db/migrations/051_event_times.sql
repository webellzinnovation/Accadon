-- A tournament runs on one time model: every date carries its time of day.
-- Times are wall-clock in the event's own timezone, stored separately from the
-- date so existing date-only records stay valid.
alter table tournaments add column if not exists starts_at_time time;
alter table tournaments add column if not exists ends_at_time time;
alter table tournaments add column if not exists registration_opens_time time;
alter table tournaments add column if not exists registration_closes_time time;
-- Groups plus knockout: how many go through from each group.
alter table tournament_categories add column if not exists qualifiers int check(qualifiers is null or qualifiers between 2 and 64);
