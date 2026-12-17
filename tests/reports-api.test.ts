import {test} from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import request from 'supertest';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const pw='Browser-test-only-password',origin='http://127.0.0.1:5173';
async function setup(){const db=new PGlite();for(const f of ['001_inquiries','002_academy_inquiries','003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching','011_notifications','012_payments','013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;
 const a=randomUUID();await query("INSERT INTO academies(id,name) VALUES($1,'Reports academy')",[a]);const hash=await hashPassword(pw);
 const admin=randomUUID(),coach=randomUUID();
 await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'admin@example.test','Admin',$2,'academy_admin',$3),($4,'coach@example.test','Coach One',$2,'coach',$3)",[admin,hash,a,coach]);
 const mkPlayer=async(n:number)=>{const u=randomUUID(),pr=randomUUID(),m=randomUUID();await query(`INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')`,[u,`pl${n}@example.test`,`Player ${n}`,hash]);await query("INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,$3)",[pr,u,`Player ${n}`]);await query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,'badminton','active',$4,now())",[m,a,pr,admin]);return{u,pr,m}};
 const p1=await mkPlayer(1),p2=await mkPlayer(2);
 const app=createApp(undefined,pool);
 async function login(email:string,portal='workspace'){const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]}
 return{db,app,a,admin,coach,p1,p2,login}}

test('attendance reports: per-player totals and the day-by-day register',async(t)=>{const{app,a,coach,p1,p2,login,db}=await setup();t.after(()=>db.close());
 const ac=await login('admin@example.test','partner');
 const b=(await request(app).post('/api/live/batches').set('Origin',origin).set('Cookie',ac).send({name:'Batch A',sport:'badminton',coach_id:coach})).body.id;
 for(const p of[p1,p2])await request(app).post(`/api/live/batches/${b}/members`).set('Origin',origin).set('Cookie',ac).send({membership_id:p.m});
 const cc=await login('coach@example.test');
 await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',cc).send({date:'2026-12-01',slot:'morning',marks:[{profile_id:p1.pr,status:'present'},{profile_id:p2.pr,status:'absent'}]});
 await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',cc).send({date:'2026-12-02',slot:'evening',marks:[{profile_id:p1.pr,status:'present'},{profile_id:p2.pr,status:'excused'}]});
 const rep=await request(app).get('/api/live/reports/attendance?from=2026-12-01&to=2026-12-31').set('Cookie',ac);
 assert.equal(rep.status,200);const r1=rep.body.batches.find((r:{profile_id:string})=>r.profile_id===p1.pr);assert.equal(r1.present,2);assert.equal(r1.absent,0);
 const r2=rep.body.batches.find((r:{profile_id:string})=>r.profile_id===p2.pr);assert.equal(r2.absent,1);assert.equal(r2.excused,1);
 const reg=await request(app).get(`/api/live/reports/attendance/register?batch_id=${b}&from=2026-12-01&to=2026-12-31`).set('Cookie',ac);
 assert.deepEqual(reg.body.days,['2026-12-01','2026-12-02']);assert.equal(reg.body.marks.length,4);assert.equal(reg.body.members.length,2);
 // coach sees the same reports for their own batch
 const crep=await request(app).get('/api/live/reports/attendance?from=2026-12-01&to=2026-12-31').set('Cookie',cc);assert.equal(crep.body.batches.length,2);
 const flipped=await request(app).get('/api/live/reports/attendance?from=2026-12-31&to=2026-12-01').set('Cookie',ac);assert.equal(flipped.status,422)});
