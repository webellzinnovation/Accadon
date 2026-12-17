import {test} from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import request from 'supertest';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const pw='Browser-test-only-password',origin='http://127.0.0.1:5173';
async function setup(){const db=new PGlite();for(const f of ['001_inquiries','002_academy_inquiries','003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching','011_notifications','012_payments','013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;
 const a=randomUUID();await query("INSERT INTO academies(id,name) VALUES($1,'Attendance academy')",[a]);const hash=await hashPassword(pw);
 const admin=randomUUID(),coach=randomUUID(),coach2=randomUUID(),asst=randomUUID();
 await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'admin@example.test','Admin',$2,'academy_admin',$3),($4,'coach@example.test','Coach One',$2,'coach',$3),($5,'coach2@example.test','Coach Two',$2,'coach',$3),($6,'asst@example.test','Assistant',$2,'assistant_coach',$3)",[admin,hash,a,coach,coach2,asst]);
 const mkPlayer=async(n:number)=>{const u=randomUUID(),pr=randomUUID(),m=randomUUID();await query(`INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')`,[u,`pl${n}@example.test`,`Player ${n}`,hash]);await query("INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,$3)",[pr,u,`Player ${n}`]);await query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,'badminton','active',$4,now())",[m,a,pr,admin]);return{u,pr,m}};
 const p1=await mkPlayer(1),p2=await mkPlayer(2),p3=await mkPlayer(3);
 const app=createApp(undefined,pool);
 async function login(email:string,portal='workspace'){const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]}
 return{db,app,a,admin,coach,coach2,p1,p2,p3,login}}
async function mkBatch(app:unknown,adminCookie:string,coach:string){const r=await request(app as Parameters<typeof request>[0]).post('/api/live/batches').set('Origin',origin).set('Cookie',adminCookie).send({name:'Batch A',sport:'badminton',coach_id:coach,schedule_label:'Mon 5-6 PM',venue:'Hall 1'});assert.equal(r.status,201,JSON.stringify(r.body));return r.body.id as string}
const today=new Date().toISOString().slice(0,10);

test('attendance: coach marks, upsert updates the same register, roster reads back',async(t)=>{const{app,a,coach,p1,p2,login,db}=await setup();t.after(()=>db.close());
 const ac=await login('admin@example.test','partner');const b=await mkBatch(app,ac,coach);
 for(const p of[p1,p2])await request(app).post(`/api/live/batches/${b}/members`).set('Origin',origin).set('Cookie',ac).send({membership_id:p.m});
 const cc=await login('coach@example.test');
 const put=await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',cc).send({date:today,slot:'morning',marks:[{profile_id:p1.pr,status:'present'},{profile_id:p2.pr,status:'absent',note:'Fever'}]});assert.equal(put.status,200,JSON.stringify(put.body));
 const get=await request(app).get(`/api/live/batches/${b}/attendance?date=${today}&slot=morning`).set('Cookie',cc);assert.equal(get.body.members.length,2);assert.equal(get.body.marks.length,2);assert.equal(get.body.marks.find((m:{profile_id:string})=>m.profile_id===p2.pr).note,'Fever');assert.equal(get.body.marks[0].marked_by_name,'Coach One');
 // Upsert: correcting a mark updates the same register instead of duplicating it
 const put2=await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',cc).send({date:today,slot:'morning',marks:[{profile_id:p2.pr,status:'excused'}]});assert.equal(put2.status,200);
 const get2=await request(app).get(`/api/live/batches/${b}/attendance?date=${today}&slot=morning`).set('Cookie',cc);assert.equal(get2.body.marks.length,2);assert.equal(get2.body.marks.find((m:{profile_id:string})=>m.profile_id===p2.pr).status,'excused');assert.equal(get2.body.marks.find((m:{profile_id:string})=>m.profile_id===p1.pr).status,'present');
 const day=await request(app).get(`/api/live/attendance/day?date=${today}`).set('Cookie',cc);assert.equal(day.body.batches.length,1);assert.equal(day.body.batches[0].slots.morning.present,1);assert.equal(day.body.batches[0].slots.morning.excused,1)});

test('attendance: future dates, non-members and bad slots are refused',async(t)=>{const{app,coach,p1,p3,login,db}=await setup();t.after(()=>db.close());
 const ac=await login('admin@example.test','partner');const b=await mkBatch(app,ac,coach);
 await request(app).post(`/api/live/batches/${b}/members`).set('Origin',origin).set('Cookie',ac).send({membership_id:p1.m});
 const cc=await login('coach@example.test');
 const future=await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',cc).send({date:'2999-01-01',slot:'morning',marks:[{profile_id:p1.pr,status:'present'}]});assert.equal(future.status,422);
 const nonMember=await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',cc).send({date:today,slot:'morning',marks:[{profile_id:p3.pr,status:'present'}]});assert.equal(nonMember.status,422);
 const badSlot=await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',cc).send({date:today,slot:'night',marks:[{profile_id:p1.pr,status:'present'}]});assert.equal(badSlot.status,422)});

test('attendance: scoping - other coach cannot mark, assistant can, admin can',async(t)=>{const{app,coach,p1,login,db}=await setup();t.after(()=>db.close());
 const ac=await login('admin@example.test','partner');const b=await mkBatch(app,ac,coach);
 await request(app).post(`/api/live/batches/${b}/members`).set('Origin',origin).set('Cookie',ac).send({membership_id:p1.m});
 const c2=await login('coach2@example.test');
 const foreign=await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',c2).send({date:today,slot:'evening',marks:[{profile_id:p1.pr,status:'present'}]});assert.equal(foreign.status,403);
 const as=await login('asst@example.test');
 const byAsst=await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',as).send({date:today,slot:'evening',marks:[{profile_id:p1.pr,status:'present'}]});assert.equal(byAsst.status,200,JSON.stringify(byAsst.body));
 const byAdmin=await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',ac).send({date:today,slot:'evening',marks:[{profile_id:p1.pr,status:'absent'}]});assert.equal(byAdmin.status,200);
 const day=await request(app).get(`/api/live/attendance/day?date=${today}`).set('Cookie',ac);assert.equal(day.body.batches[0].slots.evening.absent,1)});

test('attendance: player reads own register, other roles cannot use the player endpoint',async(t)=>{const{app,coach,p1,login,db}=await setup();t.after(()=>db.close());
 const ac=await login('admin@example.test','partner');const b=await mkBatch(app,ac,coach);
 await request(app).post(`/api/live/batches/${b}/members`).set('Origin',origin).set('Cookie',ac).send({membership_id:p1.m});
 const cc=await login('coach@example.test');
 await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',cc).send({date:today,slot:'morning',marks:[{profile_id:p1.pr,status:'present'}]});
 const pc=await login('pl1@example.test');
 const mine=await request(app).get('/api/live/attendance').set('Cookie',pc);assert.equal(mine.status,200);assert.equal(mine.body.attendance.length,1);assert.equal(mine.body.attendance[0].batch_name,'Batch A');assert.equal(mine.body.attendance[0].academy_name,'Attendance academy');
 const other=await request(app).get('/api/live/attendance').set('Cookie',cc);assert.equal(other.status,403)});
