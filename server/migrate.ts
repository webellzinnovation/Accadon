import 'dotenv/config';
import { createPool } from './db.js';
import { applyMigrations } from './migrations.js';
if (!process.env.DATABASE_URL) throw new Error('Set DATABASE_URL before running migrations.');
const pool = createPool(process.env.DATABASE_URL);
try {
  const client = await pool.connect();
  try {
    const { latest, applied } = await applyMigrations(client);
    console.log(`Migrations ready through ${latest} (${applied} applied).`);
  } finally { client.release(); }
} finally { await pool.end(); }
