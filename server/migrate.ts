import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { createPool } from './db.js';
if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL before running migrations.');
const pool = createPool(process.env.DATABASE_URL);
const client = await pool.connect();
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(61584322)');
  await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
  for (const version of ['001_inquiries', '002_academy_inquiries', '003_live_foundation', '004_parent_workspace', '005_partner_portals', '006_superadmin_console', '007_websites', '008_independent_organizers', '009_draws', '010_coaching', '011_notifications', '012_payments', '013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','026_prize_cup_cash','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup']) {
  const done = await client.query('SELECT name FROM schema_migrations WHERE name=$1', [version]);
  if (!done.rowCount) {
    await client.query(await readFile(`db/migrations/${version}.sql`, 'utf8'));
    await client.query('INSERT INTO schema_migrations(name) VALUES($1)', [version]);
  }
  console.log(`Migration ${version}: ready.`);
  }
  await client.query('COMMIT');
} catch (error) { await client.query('ROLLBACK'); throw error; }
finally { client.release(); await pool.end(); }
