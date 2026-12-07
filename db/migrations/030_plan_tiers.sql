-- Academy plan tiers. Data only, no schema change. Display prices are before GST (gst_percent in limits).
INSERT INTO plans(id,name,monthly_price_inr,limits,sort) VALUES
 ('free','Free',0,'{}',0),
 ('starter','Starter',599,'{"tournaments":null,"website":true,"custom_domain":false,"staff_seats":5,"students":30,"gst_percent":18}',1),
 ('developing','Developing',999,'{"tournaments":null,"website":true,"custom_domain":false,"staff_seats":10,"students":50,"gst_percent":18}',2),
 ('professional','Professional',3999,'{"tournaments":null,"website":true,"custom_domain":true,"staff_seats":null,"students":null,"gst_percent":18}',3)
ON CONFLICT (id) DO NOTHING;
UPDATE plans SET limits=limits||'{"students":10}'::jsonb WHERE id='free';
-- Retire the old placeholder tiers from sale unless someone is already on them.
UPDATE plans SET active=false WHERE id IN('pro','premium')
 AND NOT EXISTS(SELECT 1 FROM academy_subscriptions s WHERE s.plan_id=plans.id)
 AND NOT EXISTS(SELECT 1 FROM organizer_subscriptions s WHERE s.plan_id=plans.id);
