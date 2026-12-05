-- Assistant coach: academy staff who record assessments (and mark attendance when it
-- ships) but cannot create batches or manage packages. Academy-scoped, like coaches.
ALTER TABLE app_users DROP CONSTRAINT app_users_role_check;
ALTER TABLE app_users ADD CONSTRAINT app_users_role_check CHECK(role IN ('superadmin','academy_admin','organizer','family','player','parent','coach','assistant_coach'));
ALTER TABLE app_users DROP CONSTRAINT app_users_scope_check;
ALTER TABLE app_users ADD CONSTRAINT app_users_scope_check CHECK((role IN ('superadmin','player','parent') AND academy_id IS NULL) OR (role IN ('academy_admin','family','coach','assistant_coach') AND academy_id IS NOT NULL) OR (role='organizer' AND academy_id IS NULL));
