import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {mkdtemp, readdir, copyFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {applyMigrations} from '../server/migrations.js';

test('release migrations upgrade 032 to 046 in order and do not replay plans',async()=>{
 const db=new PGlite(), old=await mkdtemp(join(tmpdir(),'accadon-migrations-test-'));
 const client={query:async(sql:string,p?:string[])=>{
  if(p)return db.query<{name:string}>(sql,p);
  const rs=await db.exec(sql); return {rows:rs.at(-1)?.rows as {name:string}[]??[]};
 }};
 try {
  const previous=(await readdir('db/migrations')).sort().slice(0,32);
  for(const file of previous)await copyFile(join('db/migrations',file),join(old,file));
  assert.deepEqual(await applyMigrations(client,old),{latest:'032_plan_cleanup',applied:32});
  const plans=(await db.query('SELECT * FROM plans ORDER BY id')).rows;
  assert.deepEqual(await applyMigrations(client),{latest:'046_member_ids',applied:14});
  assert.deepEqual((await db.query('SELECT * FROM plans ORDER BY id')).rows,plans);
  assert.deepEqual(await applyMigrations(client),{latest:'046_member_ids',applied:0});
 } finally {await db.close(); await rm(old,{recursive:true,force:true});}
});
