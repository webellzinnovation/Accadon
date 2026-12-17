import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {mkdtemp, readdir, readFile, copyFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {applyMigrations} from '../server/migrations.js';

test('release migrations apply every file in order, preserve plans on upgrade, and do nothing on rerun',async()=>{
 const dir='db/migrations';
 const files=(await readdir(dir,{withFileTypes:true})).filter(f=>f.isFile()&&f.name.endsWith('.sql')).map(f=>f.name).sort();
 const names=files.map(file=>file.slice(0,-4));
 const latest=names.at(-1);
 const previous=files.slice(0,32);
 assert.equal(previous.at(-1),'032_plan_cleanup.sql','the upgrade starts from the historical plan cleanup');
 assert(files.length>previous.length,'the upgrade must exercise at least one later migration');
 const sources=await Promise.all(files.map(file=>readFile(join(dir,file),'utf8')));
 const migrationSQL=new Set(sources);
 const ranSQL:string[]=[], recorded:string[]=[];
 const db=new PGlite(), old=await mkdtemp(join(tmpdir(),'accadon-migrations-test-'));
 const client={query:async(sql:string,p?:string[])=>{
  if(p){
   const result=await db.query<{name:string}>(sql,p);
   if(sql.startsWith('INSERT INTO schema_migrations('))recorded.push(p[0]);
   return result;
  }
  const rs=await db.exec(sql);
  if(migrationSQL.has(sql))ranSQL.push(sql);
  return {rows:(rs.at(-1)?.rows??[]) as {name:string}[]};
 }};
 try {
  for(const file of previous)await copyFile(join(dir,file),join(old,file));
  assert.deepEqual(await applyMigrations(client,old),{latest:names[31],applied:previous.length});
  const plans=(await db.query('SELECT * FROM plans ORDER BY id')).rows;
  assert.deepEqual(await applyMigrations(client),{latest,applied:files.length-previous.length});
  assert.deepEqual(ranSQL,sources,'migration SQL must run once per file, in filename order');
  assert.deepEqual(recorded,names,'the runner must record every file in the same order');
  assert.deepEqual((await db.query<{name:string}>('SELECT name FROM schema_migrations ORDER BY name')).rows.map(({name})=>name),names);
  assert.deepEqual((await db.query('SELECT * FROM plans ORDER BY id')).rows,plans);
  assert.deepEqual(await applyMigrations(client),{latest,applied:0});
  assert.deepEqual(ranSQL,sources,'no migration SQL may run on replay');
  assert.deepEqual(recorded,names,'no migration entries may be written on replay');
 } finally {await db.close(); await rm(old,{recursive:true,force:true});}
});
