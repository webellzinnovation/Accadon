-- The demo super admin address was published with its password by the demo
-- panel's own endpoint. That password is public, so the account is retired
-- rather than left with a known one. Reversible: set active back to true with a
-- fresh password when a demo console is wanted again.
update app_users set active=false where lower(email)='demo.superadmin@accadon.in';
delete from demo_credentials where lower(email)='demo.superadmin@accadon.in';
