-- Tournaments are unlimited and free on every plan. Drop the tournament cap from plan limits.
-- tournaments_credit columns stay (unused) so this stays additive and reversible.
UPDATE plans SET limits=limits-'tournaments';
