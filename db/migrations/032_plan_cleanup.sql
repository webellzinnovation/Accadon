-- Plans: only Free, Starter, Developing, Professional remain. Website builder is Professional only.
-- Data only. Existing subscribers of the retired placeholder plans are moved so nobody loses access:
--  Premium -> Professional. Pro -> Developing, unless the academy already has a website (then Professional keeps it).
UPDATE plans SET limits=jsonb_set(limits,'{website}','false') WHERE id IN('free','starter','developing');
UPDATE plans SET limits=jsonb_set(limits,'{website}','true') WHERE id='professional';
UPDATE academy_subscriptions s SET plan_id='professional',updated_at=now() WHERE plan_id='premium';
DO $$ BEGIN IF to_regclass('academy_websites') IS NOT NULL THEN
 UPDATE academy_subscriptions s SET plan_id='professional',updated_at=now() WHERE plan_id='pro' AND EXISTS(SELECT 1 FROM academy_websites w WHERE w.academy_id=s.academy_id);
END IF; END $$;
UPDATE academy_subscriptions SET plan_id='developing',updated_at=now() WHERE plan_id='pro';
UPDATE organizer_subscriptions SET plan_id='developing' WHERE plan_id IN('pro','premium');
DELETE FROM plans WHERE id IN('pro','premium');
