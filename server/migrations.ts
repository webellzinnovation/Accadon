import { readdir, readFile } from 'node:fs/promises';

type MigrationClient = { query(sql: string, params?: string[]): Promise<{rows: {name: string}[]}> };
export async function applyMigrations(client: MigrationClient, dir = 'db/migrations') {
const versions = (await readdir(dir)).filter(name => /^\d{3}_[a-z0-9_]+\.sql$/.test(name)).sort();
if (!versions.length || versions.some((name, i) => Number(name.slice(0, 3)) !== i + 1)) {
  throw new Error('Migration files must form a contiguous, uniquely numbered sequence from 001.');
}
try {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock(61584322)');
  await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
  const applied = await client.query('SELECT name FROM schema_migrations');
  const known = new Set(versions.map(file => file.slice(0, -4)));
  if (applied.rows.some(({ name }) => !known.has(name))) {
    throw new Error('Database has migrations this release does not recognize.');
  }
  const done = new Set(applied.rows.map(({ name }) => name));
  for (const file of versions) {
    const version = file.slice(0, -4);
    if (done.has(version)) continue;
    await client.query(await readFile(`${dir}/${file}`, 'utf8'));
    await client.query('INSERT INTO schema_migrations(name) VALUES($1)', [version]);
  }
  await client.query('COMMIT');
  return { latest: versions.at(-1)!.slice(0,-4), applied: versions.length - done.size };
} catch (error) { await client.query('ROLLBACK'); throw error; }
}
