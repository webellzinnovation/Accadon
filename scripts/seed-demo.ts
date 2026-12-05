// Run against a target DATABASE_URL to create/refresh the demo academies and
// one login per role. Passwords come from SEED_PW_* env vars (12-128 chars),
// are hashed immediately and never printed. Safe to re-run: upserts by email.
import 'dotenv/config';
import {z} from 'zod';
import {createPool} from '../server/db.js';
import {seedDemo,SEED_ENV_KEYS} from '../server/seed-demo.js';
const config=z.object({DATABASE_URL:z.string().min(1)}).parse(process.env);
const passwords:Record<string,string>={};
for(const key of SEED_ENV_KEYS){
 const value=process.env[key];
 if(!value)throw new Error(`Set ${key} in the environment (12-128 chars). Never commit or print it.`);
 passwords[key.replace(/^SEED_PW_/,'')]=value;
}
const pool=createPool(config.DATABASE_URL);
try{
 const result=await seedDemo(pool,passwords);
 console.log(`Demo seed complete. ${result.accounts.length} logins ready:`);
 for(const line of result.accounts)console.log(`  ${line}`);
 console.log('Passwords were taken from the environment and are not shown here.');
}finally{await pool.end()}
