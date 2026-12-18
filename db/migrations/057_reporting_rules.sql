-- What a player needs to know before the day: the reporting time and the rules.
alter table tournaments add column if not exists reporting_time time;
alter table tournaments add column if not exists rules text not null default '';
