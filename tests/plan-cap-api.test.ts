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

test('plan cap: free plan accepts 10 students, the 11th gets an upgrade message; paid plan lifts it',async(t)=>{const{app,a,p1,p2,p3,login,db}=await setup();t.after(()=>db.close());
 await db.query("UPDATE plans SET limits=limits||'{\"students\":2}'::jsonb WHERE id='free'");
 await db.query("INSERT INTO academy_subscriptions(id,academy_id,plan_id,status) VALUES($1,$2,'free','trial')",[randomUUID(),a]);
 await db.query("UPDATE academy_memberships SET status='requested'");
 const ac=await login('admin@example.test','partner');
 const acc=(m:string)=>request(app).post(`/api/live/memberships/${m}/accept`).set('Origin',origin).set('Cookie',ac).send({});
 assert.equal((await acc(p1.m)).status,200);assert.equal((await acc(p2.m)).status,200);
 const third=await acc(p3.m);assert.equal(third.status,409);assert.match(JSON.stringify(third.body),/Upgrade your plan/);
 const sub=await request(app).get('/api/live/partner/subscription').set('Cookie',ac);assert.equal(sub.body.used_students,2);
 await db.query("UPDATE academy_subscriptions SET plan_id='professional' WHERE academy_id=$1",[a]);
 assert.equal((await acc(p3.m)).status,200)});

test('plans: tiers are seeded with student caps and GST display',async(t)=>{const{db}=await setup();t.after(()=>db.close());
 const r=await db.query("SELECT id,monthly_price_inr,limits FROM plans WHERE active ORDER BY sort");const by=Object.fromEntries(r.rows.map((x:any)=>[x.id,x]));
 assert.equal(by.free.limits.students,10);assert.equal(by.starter.monthly_price_inr,599);assert.equal(by.starter.limits.students,30);assert.equal(by.developing.monthly_price_inr,999);assert.equal(by.developing.limits.students,50);assert.equal(by.professional.monthly_price_inr,3999);assert.equal(by.professional.limits.students,null);assert.equal(by.starter.limits.gst_percent,18)});

test('approval: pending academy admin is refused, approved by superadmin API then signs in',async(t)=>{const{app,a,db,login}=await setup();t.after(()=>db.close());
 await db.query("UPDATE academies SET approval_status='pending' WHERE id=$1",[a]);
 const r=await request(app).post('/api/live/login').set('Origin',origin).send({email:'admin@example.test',password:pw,portal:'partner'});assert.equal(r.status,403);assert.match(JSON.stringify(r.body),/waiting for approval/);
 await db.query("UPDATE academies SET approval_status='approved' WHERE id=$1",[a]);await login('admin@example.test','partner')});

test('student requests: admin lists, declines and accepts; other academies are not visible',async(t)=>{const{app,p1,p2,login,db}=await setup();t.after(()=>db.close());
 await db.query("UPDATE academy_memberships SET status='requested'");
 const ac=await login('admin@example.test','partner');
 const list=await request(app).get('/api/live/memberships/requests').set('Cookie',ac);assert.equal(list.status,200);assert.equal(list.body.requests.length,3);
 assert.equal((await request(app).post(`/api/live/memberships/${p1.m}/decline`).set('Origin',origin).set('Cookie',ac).send({})).status,200);
 assert.equal((await request(app).post(`/api/live/memberships/${p2.m}/accept`).set('Origin',origin).set('Cookie',ac).send({})).status,200);
 const after=await request(app).get('/api/live/memberships/requests').set('Cookie',ac);assert.equal(after.body.requests.length,1);
 const coach=await login('coach@example.test');assert.equal((await request(app).get('/api/live/memberships/requests').set('Cookie',coach)).status,403)});

test('migration 032: retired Pro/Premium subscribers keep access, website is Professional only',async(t)=>{
 const list=[...readFileSync('server/migrate.ts','utf8').matchAll(/'(0\d\d_[a-z_0-9]+)'/g)].map(m=>m[1]);assert.ok(list.includes('032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'));
 const db=new PGlite();t.after(()=>db.close());for(const f of list.filter(x=>x<'032'))await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));
 const mk=async(n:string,plan:string,site=false)=>{const a=randomUUID();await db.query("INSERT INTO academies(id,name) VALUES($1,$2)",[a,n]);await db.query("INSERT INTO academy_subscriptions(id,academy_id,plan_id,status) VALUES($1,$2,$3,'active')",[randomUUID(),a,plan]);if(site)await db.query("INSERT INTO academy_websites(academy_id,template_id,slug,sections) VALUES($1,'vibrant-pulse',$2,'{}')",[a,n.toLowerCase()]);return a};
 const proSite=await mk('ProSite','pro',true),proPlain=await mk('ProPlain','pro'),prem=await mk('Prem','premium');
 await db.exec(readFileSync('db/migrations/032_plan_cleanup.sql','utf8'));
 const plan=async(a:string)=>(await db.query('SELECT plan_id FROM academy_subscriptions WHERE academy_id=$1',[a])).rows[0].plan_id;
 assert.equal(await plan(proSite),'professional');assert.equal(await plan(proPlain),'developing');assert.equal(await plan(prem),'professional');
 const ids=(await db.query('SELECT id FROM plans ORDER BY sort')).rows.map((r:any)=>r.id);assert.deepEqual(ids,['free','starter','developing','professional']);
 const w=Object.fromEntries((await db.query('SELECT id,limits FROM plans')).rows.map((r:any)=>[r.id,r.limits.website]));assert.deepEqual(w,{free:false,starter:false,developing:false,professional:true})});
