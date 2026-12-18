-- A place on the map. An academy carries its own coordinates and the address it
-- prints, and a tournament keeps the coordinates of the venue it was created
-- with so the public page can show a map without another lookup. All nullable:
-- nothing is guessed, and a venue with no coordinates simply has no map.
alter table academies add column if not exists latitude double precision;
alter table academies add column if not exists longitude double precision;
alter table academies add column if not exists formatted_address text not null default '';
alter table tournaments add column if not exists venue_latitude double precision;
alter table tournaments add column if not exists venue_longitude double precision;
alter table tournaments add column if not exists venue_address text not null default '';
