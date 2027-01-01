import { createApp } from '../dist-server/app.js';
import { createPool, PostgresInquiries } from '../dist-server/db.js';
const pool = process.env.DATABASE_URL ? createPool(process.env.DATABASE_URL) : undefined;
const app = createApp(pool ? new PostgresInquiries(pool) : undefined, pool);
export default app;
