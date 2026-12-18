import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { createApp } from './app.js';
import { createPool, PostgresInquiries } from './db.js';
const pool = process.env.DATABASE_URL ? createPool(process.env.DATABASE_URL) : undefined;
const app = createApp(pool ? new PostgresInquiries(pool) : undefined,pool);
if (!pool) console.warn('DATABASE_URL is missing. Inquiry submissions will return 503, never false success.');
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.resolve('dist')));
  app.get('/{*path}', (_req, res) => res.sendFile(path.resolve('dist/index.html')));
}
/* The database is brought up to the code before the door opens, because a
   constraint written only in a migration file is a constraint the live database
   never gets. It is guarded on purpose: a migration that fails must be visible,
   not fatal - a boot that throws blocks every future deploy, which is worse than
   a database that is one step behind and says so. The outcome is published on
   /api/live/version so it can be read from outside without the logs. */
const migrateStatus: {latest: string|null; applied: number; error: string|null; at: string} =
  {latest: null, applied: 0, error: null, at: new Date().toISOString()};
if (pool) {
  try {
    const { applyMigrations } = await import('./migrations.js');
    const client = await pool.connect();
    try {
      const { latest, applied } = await applyMigrations(client);
      migrateStatus.latest = latest; migrateStatus.applied = applied;
      console.log(`[boot] migrations ready through ${latest} (${applied} applied)`);
    } finally { client.release(); }
  } catch (e) {
    migrateStatus.error = (e as Error).message;
    console.error('[boot] migrations failed, starting anyway:', migrateStatus.error);
  }
}
(globalThis as unknown as {__migrate?:typeof migrateStatus}).__migrate = migrateStatus;

const server = app.listen(Number(process.env.PORT || 3001), '0.0.0.0');
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => { server.close(() => { void pool?.end().then(() => process.exit(0)); if (!pool) process.exit(0); }); });
