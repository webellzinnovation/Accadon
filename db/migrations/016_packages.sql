-- Session packages: the academy's package catalog (ported from EliteSpin's
-- AcademyPackage core: name, day type, weekly/monthly sessions, slot, price)
-- and each membership's subscription to a package. Sessions used are derived
-- from attendance_records, never double-entered. Term pricing (3/6/12 month),
-- next-month upgrades, dual approval and carry-over are later slices.
CREATE TABLE academy_packages (
  id UUID PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id),
  name TEXT NOT NULL,
  day_type TEXT NOT NULL CHECK(day_type IN ('weekdays','weekend','all')),
  weekly_sessions INTEGER NOT NULL CHECK(weekly_sessions BETWEEN 1 AND 14),
  monthly_sessions INTEGER NOT NULL CHECK(monthly_sessions BETWEEN 1 AND 62),
  preferred_slot TEXT NOT NULL DEFAULT 'mixed' CHECK(preferred_slot IN ('morning','evening','mixed')),
  price_paise INTEGER CHECK(price_paise IS NULL OR price_paise >= 0),
  description TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE player_packages (
  id UUID PRIMARY KEY,
  academy_id UUID NOT NULL REFERENCES academies(id),
  membership_id UUID NOT NULL REFERENCES academy_memberships(id),
  package_id UUID NOT NULL REFERENCES academy_packages(id),
  start_date DATE NOT NULL,
  renewal_date DATE NOT NULL,
  fee_amount_paise INTEGER CHECK(fee_amount_paise IS NULL OR fee_amount_paise >= 0),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN ('pending','paid')),
  payment_mode TEXT NOT NULL DEFAULT '',
  payment_note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','expired')),
  created_by UUID NOT NULL REFERENCES app_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK(renewal_date >= start_date)
);
CREATE UNIQUE INDEX player_packages_one_active ON player_packages(membership_id) WHERE status='active';
CREATE INDEX academy_packages_academy ON academy_packages(academy_id);
CREATE INDEX player_packages_academy ON player_packages(academy_id);
