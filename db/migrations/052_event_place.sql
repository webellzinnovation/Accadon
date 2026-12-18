-- Where an event happens: the academy now records the state beside the city it
-- already had, and a tournament keeps the city and state it was created in next
-- to its venue. Additive only; existing rows keep empty values and nothing is
-- rewritten except the state of academies whose city already names it.
alter table academies add column if not exists state text not null default '';
alter table tournaments add column if not exists city text not null default '';
alter table tournaments add column if not exists state text not null default '';
update academies set state='Karnataka' where state='' and (city ilike '%bengaluru%' or city ilike '%bangalore%');
