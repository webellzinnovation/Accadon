import {test} from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import type pg from 'pg';
import {createApp} from '../server/app.js';
import {hashPassword} from '../server/live.js';

const origin='http://127.0.0.1:5173';
const pw='Synthetic-test-only-password';

async function setup(){
 const db=new PGlite();
 for(const f of ['003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','008_independent_organizers','009_draws','010_coaching','011_notifications','013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));
 const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};
 const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;
 const a=randomUUID(),other=randomUUID();
 await query("INSERT INTO academies(id,name) VALUES($1,'Assistant academy'),($2,'Other academy')",[a,other]);
 const hash=await hashPassword(pw);
 const ids:Record<string,string>={};
 for(const [name,role,academy] of [['admin','academy_admin',a],['coach','coach',a],['assistant','assistant_coach',a],['otherassistant','assistant_coach',other]] as const){
  const id=randomUUID();ids[name]=id;
  await query('INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,$2,$3,$4,$5,$6)',[id,`${name}@example.test`,name,hash,role,academy]);
 }
 // A player with an active membership in academy a, and one in the other academy.
 const memberProfile=randomUUID(),otherProfile=randomUUID();
 await query("INSERT INTO player_profiles(id,display_name) VALUES($1,'Member Kid'),($2,'Other Kid')",[memberProfile,otherProfile]);
 const membership=randomUUID();
 await query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,'badminton','active',$4,now()),($5,$6,$7,'badminton','active',$8,now())",[membership,a,memberProfile,ids.admin,randomUUID(),other,otherProfile,ids.otherassistant]);
 // A batch coached by coach, containing the member; an empty batch in the other academy.
 const batch=randomUUID(),otherBatch=randomUUID();
 await query("INSERT INTO batches(id,academy_id,name,sport,coach_id) VALUES($1,$2,'U-13','badminton',$3),($4,$5,'Other batch','badminton',$6)",[batch,a,ids.coach,otherBatch,other,ids.otherassistant]);
 await query('INSERT INTO batch_members(id,batch_id,membership_id,added_by) VALUES($1,$2,$3,$4)',[randomUUID(),batch,membership,ids.admin]);
 const app=createApp(undefined,pool);
 async function login(name:string,portal='workspace'){
  const r=await request(app).post('/api/live/login').set('Origin',origin).send({email:`${name}@example.test`,password:pw,portal});
  assert.equal(r.status,200,JSON.stringify(r.body));
  return r.headers['set-cookie'][0].split(';')[0];
 }
 return{db,app,a,other,ids,memberProfile,otherProfile,membership,batch,otherBatch,login};
}

test('assistant coach signs in at the workspace portal and reads academy batches and memberships',async()=>{
 const s=await setup();
 try{
  const assistant=await s.login('assistant');
  const batches=await request(s.app).get('/api/live/batches').set('Origin',origin).set('Cookie',assistant);
  assert.equal(batches.status,200);
  assert.equal(batches.body.batches.length,1,'academy-wide batch read');
  assert.equal(batches.body.batches[0].id,s.batch);
  const members=await request(s.app).get(`/api/live/batches/${s.batch}/members`).set('Origin',origin).set('Cookie',assistant);
  assert.equal(members.status,200,'read batch roster');
  assert.equal(members.body.members.length,1);
  const memberships=await request(s.app).get('/api/live/memberships').set('Origin',origin).set('Cookie',assistant);
  assert.equal(memberships.status,200);
  assert.equal(memberships.body.memberships.length,1);
 }finally{await s.db.close()}
});

test('assistant coach records and edits assessments for academy members, never outside the academy',async()=>{
 const s=await setup();
 try{
  const assistant=await s.login('assistant');
  const create=await request(s.app).post('/api/live/assessments').set('Origin',origin).set('Cookie',assistant).send({profile_id:s.memberProfile,batch_id:s.batch,assessed_on:'2026-12-05',rating:4,strengths:'Quick feet',focus:'Net play'});
  assert.equal(create.status,201,JSON.stringify(create.body));
  const outside=await request(s.app).post('/api/live/assessments').set('Origin',origin).set('Cookie',assistant).send({profile_id:s.otherProfile,assessed_on:'2026-12-05',rating:3,strengths:'x',focus:'y'});
  assert.equal(outside.status,422,'cannot assess players outside the academy');
  const wrongBatch=await request(s.app).post('/api/live/assessments').set('Origin',origin).set('Cookie',assistant).send({profile_id:s.memberProfile,batch_id:s.otherBatch,assessed_on:'2026-12-05',rating:3,strengths:'x',focus:'y'});
  assert.equal(wrongBatch.status,403,'batch outside the academy');
  const edit=await request(s.app).patch(`/api/live/assessments/${create.body.id}`).set('Origin',origin).set('Cookie',assistant).send({rating:5});
  assert.equal(edit.status,200,'edits own recording');
  const coach=await s.login('coach');
  const steal=await request(s.app).patch(`/api/live/assessments/${create.body.id}`).set('Origin',origin).set('Cookie',coach).send({rating:1});
  assert.equal(steal.status,403,'others cannot edit it');
 }finally{await s.db.close()}
});

test('assistant coach cannot create or edit batches, manage accounts, or touch payments',async()=>{
 const s=await setup();
 try{
  const assistant=await s.login('assistant');
  assert.equal((await request(s.app).post('/api/live/batches').set('Origin',origin).set('Cookie',assistant).send({name:'Nope',sport:'badminton',schedule_label:'',venue:''})).status,403);
  assert.equal((await request(s.app).post(`/api/live/batches/${s.batch}/members`).set('Origin',origin).set('Cookie',assistant).send({membership_id:s.membership})).status,403,'cannot add batch members');
  assert.equal((await request(s.app).get('/api/live/payment-settings').set('Origin',origin).set('Cookie',assistant)).status,403,'no gateway settings');
  assert.equal((await request(s.app).get('/api/live/users').set('Origin',origin).set('Cookie',assistant)).status,403,'no account management');
  assert.equal((await request(s.app).post('/api/live/users').set('Origin',origin).set('Cookie',assistant).send({email:'x@example.test',display_name:'X',password:'Long-enough-password',role:'coach',academy_id:s.a})).status,403);
 }finally{await s.db.close()}
});

test('academy admin provisions assistant coach accounts inside their own academy only',async()=>{
 const s=await setup();
 try{
  const admin=await s.login('admin','partner');
  const ok=await request(s.app).post('/api/live/users').set('Origin',origin).set('Cookie',admin).send({email:'assistant2@example.test',display_name:'Second Assistant',password:'Long-enough-password',role:'assistant_coach',academy_id:s.a});
  assert.equal(ok.status,201,JSON.stringify(ok.body));
  const cross=await request(s.app).post('/api/live/users').set('Origin',origin).set('Cookie',admin).send({email:'assistant3@example.test',display_name:'Third Assistant',password:'Long-enough-password',role:'assistant_coach',academy_id:s.other});
  assert.equal(cross.status,403,'no cross-academy provisioning');
  const login=await request(s.app).post('/api/live/login').set('Origin',origin).send({email:'assistant2@example.test',password:'Long-enough-password',portal:'workspace'});
  assert.equal(login.status,200,'provisioned assistant can sign in');
 }finally{await s.db.close()}
});
