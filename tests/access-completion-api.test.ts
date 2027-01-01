import {test} from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import request from 'supertest';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
import {MIGRATIONS} from './migrations.js';
const pw='Browser-test-only-password',origin='http://127.0.0.1:5173';
async function setup(){const db=new PGlite();for(const f of MIGRATIONS)await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));
 const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};
 const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;
 const hash=await hashPassword(pw);
 const acadA=randomUUID(),acadB=randomUUID();
 await query("INSERT INTO academies(id,name) VALUES($1,'Academy A'),($2,'Academy B')",[acadA,acadB]);
 const ids:Record<string,string>={};
 const user=async(key:string,email:string,role:string,acad:string|null)=>{const id=randomUUID();ids[key]=id;await query('INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,$2,$3,$4,$5,$6)',[id,email,key,hash,role,acad]);return id};
 await user('super','super@example.test','superadmin',null);
 await user('adminA','admina@example.test','academy_admin',acadA);
 await user('adminB','adminb@example.test','academy_admin',acadB);
 await user('coachA','coacha@example.test','coach',acadA);
 await user('coachB','coachb@example.test','coach',acadB);
 await user('organiser','org@example.test','organizer',null);
 await user('parent','parent@example.test','parent',null);
 const player=async(key:string,email:string,acad:string)=>{const u=await user(key,email,'player',null);const pr=randomUUID(),m=randomUUID();ids[key+'Profile']=pr;
  await query("INSERT INTO player_profiles(id,account_id,display_name,phone,email) VALUES($1,$2,$3,'+919999999999',$4)",[pr,u,key,email]);
  await query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,'table_tennis','active',$4,now())",[m,acad,pr,ids.super]);return{pr,m}};
 const pA=await player('playerA','playera@example.test',acadA);
 const pB=await player('playerB','playerb@example.test',acadB);
 await query("INSERT INTO guardian_profile_links(guardian_account_id,child_profile_id,relationship,status,verified_at) VALUES($1,$2,'parent','verified',now())",[ids.parent,pA.pr]);
 const batch=randomUUID();await query("INSERT INTO batches(id,academy_id,coach_id,name,sport) VALUES($1,$2,$3,'Batch A','table_tennis')",[batch,acadA,ids.coachA]);
 await query('INSERT INTO batch_members(id,batch_id,membership_id,added_by) VALUES($1,$2,$3,$4)',[randomUUID(),batch,pA.m,ids.adminA]);
 const app=createApp(undefined,pool);
 async function login(email:string,portal='workspace'){const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]}
 return{db,app,ids,acadA,acadB,pA,pB,batch,login,query}}

test('announcements stay inside the academy; player and parent read their own',async(t)=>{
 const{app,login,db}=await setup();t.after(()=>db.close());
 const admin=await login('admina@example.test','partner');
 const post=await request(app).post('/api/live/announcements').set('Origin',origin).set('Cookie',admin).send({title:'Batch moved',body:'Saturday 9am',audience:'academy'});
 assert.equal(post.status,201,JSON.stringify(post.body));
 const player=await login('playera@example.test');const mine=await request(app).get('/api/live/announcements').set('Cookie',player);
 assert.equal(mine.body.announcements.length,1);
 const other=await login('playerb@example.test');const none=await request(app).get('/api/live/announcements').set('Cookie',other);
 assert.equal(none.body.announcements.length,0);
 const parent=await login('parent@example.test');const seen=await request(app).get('/api/live/announcements').set('Cookie',parent);
 assert.equal(seen.body.announcements.length,1);
 const adminB=await login('adminb@example.test','partner');
 const cross=await request(app).patch(`/api/live/announcements/${post.body.id}`).set('Origin',origin).set('Cookie',adminB).send({title:'Hijack'});
 assert.equal(cross.status,403)});

test('coach sees assigned players only, contact redacted; combined coach+admin widens to own academy',async(t)=>{
 const{app,login,ids,pA,pB,db}=await setup();t.after(()=>db.close());
 const coach=await login('coacha@example.test');
 const list=await request(app).get('/api/live/academy/players').set('Cookie',coach);
 assert.equal(list.status,200,JSON.stringify(list.body));
 assert.deepEqual(list.body.players.map((p:{name:string})=>p.name),['playerA']);
 const detail=await request(app).get(`/api/live/academy/players/${pA.pr}`).set('Cookie',coach);
 assert.equal(detail.body.player.phone,'');assert.equal(detail.body.player.email,'');assert.equal(detail.body.player.fee_paise,null);
 const cross=await request(app).get(`/api/live/academy/players/${pB.pr}`).set('Cookie',coach);
 assert.equal(cross.status,404);
 const admin=await login('admina@example.test','partner');
 const combine=await request(app).post(`/api/live/users/${ids.coachA}/roles`).set('Origin',origin).set('Cookie',admin).send({additional_roles:['academy_admin']});
 assert.equal(combine.status,200,JSON.stringify(combine.body));
 const combined=await login('coacha@example.test','partner');
 const ann=await request(app).post('/api/live/announcements').set('Origin',origin).set('Cookie',combined).send({title:'Coach admin notice',audience:'coaches'});
 assert.equal(ann.status,201)});

test('parent reads kid assessments only; admin can assess own academy',async(t)=>{
 const{app,login,pA,pB,batch,db}=await setup();t.after(()=>db.close());
 const admin=await login('admina@example.test','partner');
 const made=await request(app).post('/api/live/assessments').set('Origin',origin).set('Cookie',admin)
  .send({profile_id:pA.pr,batch_id:batch,assessed_on:'2027-01-01',rating:4,strengths:'Footwork',focus:'Receive'});
 assert.equal(made.status,201,JSON.stringify(made.body));
 const cross=await request(app).post('/api/live/assessments').set('Origin',origin).set('Cookie',admin)
  .send({profile_id:pB.pr,assessed_on:'2027-01-01',rating:4,strengths:'',focus:''});
 assert.ok([403,422].includes(cross.status),String(cross.status));
 const parent=await login('parent@example.test');
 const kid=await request(app).get(`/api/live/assessments?profile_id=${pA.pr}`).set('Cookie',parent);
 assert.equal(kid.body.assessments.length,1);
 const foreign=await request(app).get(`/api/live/assessments?profile_id=${pB.pr}`).set('Cookie',parent);
 assert.equal(foreign.status,404)});

test('private match notes: player, parent and own coach only',async(t)=>{
 const{app,login,ids,pA,pB,acadA,query,db}=await setup();t.after(()=>db.close());
 const tour=randomUUID(),draw=randomUUID(),match=randomUUID();
 await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status) VALUES($1,$2,$3,'Cup','table_tennis','single_elimination','published')",[tour,acadA,ids.adminA]);
 await query("INSERT INTO tournament_draws(id,tournament_id,format,status,created_by) VALUES($1,$2,'single_elimination','active',$3)",[draw,tour,ids.adminA]);
 await query("INSERT INTO tournament_matches(id,draw_id,round,position,player_a,player_b,court) VALUES($1,$2,1,1,$3,$4,'Table 1')",[match,draw,pA.pr,pB.pr]);
 const coach=await login('coacha@example.test');
 const saved=await request(app).post(`/api/live/matches/${match}/notes`).set('Origin',origin).set('Cookie',coach)
  .send({profile_id:pA.pr,strengths:'Fast forehand',weaknesses:'Receive',opponent_strengths:'Block',opponent_weaknesses:'Backhand'});
 assert.equal(saved.status,201,JSON.stringify(saved.body));
 const player=await login('playera@example.test');
 const mine=await request(app).get(`/api/live/matches/${match}/notes?profile_id=${pA.pr}`).set('Cookie',player);
 assert.equal(mine.body.notes.length,1);
 const parent=await login('parent@example.test');
 const seen=await request(app).get(`/api/live/matches/${match}/notes?profile_id=${pA.pr}`).set('Cookie',parent);
 assert.equal(seen.body.notes.length,1);
 const opponent=await login('playerb@example.test');
 const denied=await request(app).get(`/api/live/matches/${match}/notes?profile_id=${pA.pr}`).set('Cookie',opponent);
 assert.equal(denied.status,403);
 const admin=await login('admina@example.test','partner');
 const adminDenied=await request(app).get(`/api/live/matches/${match}/notes?profile_id=${pA.pr}`).set('Cookie',admin);
 assert.equal(adminDenied.status,403);
 const coachB=await login('coachb@example.test');
 const crossCoach=await request(app).get(`/api/live/matches/${match}/notes?profile_id=${pA.pr}`).set('Cookie',coachB);
 assert.equal(crossCoach.status,403)});

test('organiser invite by email links existing profile, no duplicate; superadmin support view is audited',async(t)=>{
 const{app,login,ids,pA,query,db}=await setup();t.after(()=>db.close());
 const tour=randomUUID();
 await query("INSERT INTO tournaments(id,owner_id,name,sport,format,status) VALUES($1,$2,'Open Cup','table_tennis','single_elimination','published')",[tour,ids.organiser]);
 const org=await login('org@example.test','partner');
 const invited=await request(app).post(`/api/live/tournaments/${tour}/invite-entry`).set('Origin',origin).set('Cookie',org).send({email:'parent@example.test'});
 assert.equal(invited.status,201,JSON.stringify(invited.body));
 assert.equal(invited.body.profile_id,pA.pr);
 const dup=await request(app).post(`/api/live/tournaments/${tour}/invite-entry`).set('Origin',origin).set('Cookie',org).send({email:'playera@example.test'});
 assert.equal(dup.status,409);
 const superAdmin=await login('super@example.test','superadmin');
 const support=await request(app).post(`/api/live/console/users/${ids.coachA}/support-view`).set('Origin',origin).set('Cookie',superAdmin).send({reason:'Fixing reported issue'});
 assert.equal(support.status,200,JSON.stringify(support.body));
 assert.ok(String(support.headers['set-cookie']).includes('accadon_impersonator'));
 const audit=await request(app).get('/api/live/console/audit').set('Cookie',superAdmin);
 assert.ok(audit.body.events.some((e:{action:string})=>e.action==='support_view_started'))});
