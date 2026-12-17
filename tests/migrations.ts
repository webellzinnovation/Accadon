import {readdirSync} from 'node:fs';

/* The migration chain, read from disk in filename order. Test harnesses used to
   carry their own hardcoded copy of this list and stopped at 032, so nine
   migrations never ran in a test and the first query against a column they add
   failed. One list, derived from the directory, cannot fall behind again. */
export const MIGRATIONS: string[] = readdirSync(new URL('../db/migrations', import.meta.url))
  .filter(f => f.endsWith('.sql'))
  .map(f => f.slice(0, -4))
  .sort();

export async function applyMigrations(db: {exec(sql: string): Promise<unknown>}, readFile: (name: string) => string) {
  for (const name of MIGRATIONS) await db.exec(readFile(name));
}
