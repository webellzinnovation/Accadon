// Onboarding: role chooser after Google provisioning, self-service display
// name, and child date-of-birth (age selection) in the parent workspace.
import {test} from 'node:test';import assert from 'node:assert/strict';import request from 'supertest';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const origin='http://127.0.0.1:5173';const pw='Synthetic-test-only-password';
async function setup(){
 const db=new PGlite();
 for(const f of ['003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching','011_notifications','012_payments','013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));
 const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};
 const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;
 const hash=await hashPassword(pw);
 await query("INSERT INTO app_users(id,email,display_name,password_hash,role,role_pending) VALUES($1,'pending@example.test','Pending User',$2,'player',true)",[randomUUID(),hash]);
 await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'settled@example.test','Settled Player',$2,'player')",[randomUUID(),hash]);
 await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'parent@example.test','Parent One',$2,'parent')",[randomUUID(),hash]);
 await query("INSERT INTO parent_profiles(account_id,name) SELECT id,'Parent One' FROM app_users WHERE email='parent@example.test'");
 await query("INSERT INTO sport_definitions(id,name,enabled) VALUES('badminton','Badminton',true) ON CONFLICT DO NOTHING");
 const app=createApp(undefined,pool);
 const login=async(email:string)=>{const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal:'workspace'});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]};
 return{db,query,app,login};
}

test('pending account sees role_pending, picks parent, gets a parent profile',async()=>{const s=await setup();try{
 const cookie=await s.login('pending@example.test');
 const me=await request(s.app).get('/api/live/me').set('Cookie',cookie);
 assert.equal(me.body.user.role_pending,true);
 const pick=await request(s.app).post('/api/live/onboarding/role').set('Origin',origin).set('Cookie',cookie).send({role:'parent'});
 assert.equal(pick.status,200,JSON.stringify(pick.body));
 const after=await request(s.app).get('/api/live/me').set('Cookie',cookie);
 assert.equal(after.body.user.role,'parent');assert.equal(after.body.user.role_pending,false);
 const pp=(await s.query("SELECT name FROM parent_profiles WHERE name='Pending User'")).rows[0];
 assert(pp,'parent profile created');
 const again=await request(s.app).post('/api/live/onboarding/role').set('Origin',origin).set('Cookie',cookie).send({role:'player'});
 assert.equal(again.status,409);
}finally{await s.db.close()}});

test('settled account cannot re-pick a role; player choice keeps player role',async()=>{const s=await setup();try{
 const settled=await s.login('settled@example.test');
 const refused=await request(s.app).post('/api/live/onboarding/role').set('Origin',origin).set('Cookie',settled).send({role:'parent'});
 assert.equal(refused.status,409);
 await s.query("UPDATE app_users SET role_pending=true WHERE email='settled@example.test'");
 const pick=await request(s.app).post('/api/live/onboarding/role').set('Origin',origin).set('Cookie',settled).send({role:'player'});
 assert.equal(pick.status,200);
 const after=await request(s.app).get('/api/live/me').set('Cookie',settled);
 assert.equal(after.body.user.role,'player');assert.equal(after.body.user.role_pending,false);
}finally{await s.db.close()}});

test('display name self-edit updates the account',async()=>{const s=await setup();try{
 const cookie=await s.login('settled@example.test');
 const r=await request(s.app).patch('/api/live/me').set('Origin',origin).set('Cookie',cookie).send({display_name:'Settled Name'});
 assert.equal(r.status,200,JSON.stringify(r.body));
 const me=await request(s.app).get('/api/live/me').set('Cookie',cookie);
 assert.equal(me.body.user.display_name,'Settled Name');
}finally{await s.db.close()}});

test('child date of birth is stored, editable and cannot be in the future',async()=>{const s=await setup();try{
 const cookie=await s.login('parent@example.test');
 const future=new Date(Date.now()+86400000*30).toISOString().slice(0,10);
 const bad=await request(s.app).post('/api/live/parent/kids').set('Origin',origin).set('Cookie',cookie).send({display_name:'Kid Future',sports:['badminton'],guardian_consent:true,date_of_birth:future});
 assert.equal(bad.status,422);
 const ok=await request(s.app).post('/api/live/parent/kids').set('Origin',origin).set('Cookie',cookie).send({display_name:'Kid One',sports:['badminton'],guardian_consent:true,date_of_birth:'2016-05-04'});
 assert.equal(ok.status,201,JSON.stringify(ok.body));
 let ws=(await request(s.app).get('/api/live/parent/workspace').set('Cookie',cookie)).body;
 assert.equal(ws.kids[0].date_of_birth.slice(0,10),'2016-05-04');
 const upd=await request(s.app).put('/api/live/parent/kids/'+ok.body.id).set('Origin',origin).set('Cookie',cookie).send({display_name:'Kid One',sports:['badminton'],date_of_birth:'2015-04-03'});
 assert.equal(upd.status,200,JSON.stringify(upd.body));
 ws=(await request(s.app).get('/api/live/parent/workspace').set('Cookie',cookie)).body;
 assert.equal(ws.kids[0].date_of_birth.slice(0,10),'2015-04-03');
}finally{await s.db.close()}});
