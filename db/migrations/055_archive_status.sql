-- An event can be archived: kept with its entries, results and payments, and
-- taken out of every public and player list, instead of being destroyed.
alter table tournaments drop constraint if exists tournaments_status_check;
alter table tournaments add constraint tournaments_status_check check(status in ('draft','published','completed','cancelled','archived'));
