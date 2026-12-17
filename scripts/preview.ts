// Preview server: the real Accadon app on a scratch, embedded Postgres (PGlite)
// with the demo data seeded. Nothing here touches production or the release
// database. Run with: npx tsx scripts/preview.ts
import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import {readdirSync, readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import type pg from 'pg';
import {createApp} from '../server/app.js';
import {seedDemo} from '../server/seed-demo.js';
import {seedSeasonDemo} from '../server/season-demo.js';

const DATA_DIR = process.env.PREVIEW_DATA_DIR || '/workspace/preview/pgdata';
const PORT = Number(process.env.PORT || 3001);

const db = new PGlite(DATA_DIR);

const query = async (sql: string, params?: unknown[]) => {
  const r = await db.query(sql, params as unknown[]);
  return {rows: r.rows as Record<string, unknown>[], rowCount: r.rows.length || r.affectedRows || 0};
};
const client = {query, release() {}};
const pool = {query, connect: async () => client} as unknown as pg.Pool;

async function migrate() {
  await query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
  const files = readdirSync('db/migrations').filter(f => f.endsWith('.sql')).sort();
  for (const file of files) {
    const name = file.replace(/\.sql$/, '');
    const done = await query('SELECT name FROM schema_migrations WHERE name=$1', [name]);
    if (done.rowCount) continue;
    await db.exec(readFileSync(path.join('db/migrations', file), 'utf8'));
    await query('INSERT INTO schema_migrations(name) VALUES($1)', [name]);
    console.log(`migration ${name}: ready`);
  }
}

const PASSWORDS: Record<string, string> = {
  ADMIN_CREASELINE: 'PreviewDemo2026!', COACH_CREASELINE: 'PreviewDemo2026!', ASSISTANT_CREASELINE: 'PreviewDemo2026!',
  FAMILY_CREASELINE: 'PreviewDemo2026!', ORGANIZER_CREASELINE: 'PreviewDemo2026!',
  ADMIN_SMASHCRAFTERS: 'PreviewDemo2026!', COACH_SMASHCRAFTERS: 'PreviewDemo2026!', ASSISTANT_SMASHCRAFTERS: 'PreviewDemo2026!',
  FAMILY_SMASHCRAFTERS: 'PreviewDemo2026!', ORGANIZER_SMASHCRAFTERS: 'PreviewDemo2026!',
  PARENT: 'PreviewDemo2026!', PLAYER: 'PreviewDemo2026!',
};

await migrate();
const seeded = await seedDemo(pool, PASSWORDS);
console.log(`demo seed: ${seeded.accounts.length} logins`);
const season = await seedSeasonDemo(pool, PASSWORDS);
console.log(`season demo: ${season.summary}`);

const inner = createApp(undefined, pool);
// The app only accepts writes from its own origin. Behind the preview tunnel the
// public origin is whatever host the request arrived on, exactly as the real
// deployment sets PUBLIC_ORIGIN to its own site.
const app = express();
app.set('trust proxy', 1);
app.use((req, _res, next) => {
  const proto = req.get('x-forwarded-proto') || req.protocol;
  process.env.PUBLIC_ORIGIN = `${proto}://${req.get('host')}`;
  next();
});
app.use(inner);
app.use(express.static(path.resolve('dist')));
app.get('/{*path}', (_req, res) => res.sendFile(path.resolve('dist/index.html')));
const server = app.listen(PORT, '0.0.0.0', () => console.log(`preview listening on ${PORT}`));
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => server.close(() => process.exit(0)));
