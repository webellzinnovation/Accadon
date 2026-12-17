import {test} from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import request from 'supertest';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const pw='Browser-test-only-password',origin='http://127.0.0.1:5173';
async function setup(){const db=new PGlite();for(const f of ['001_inquiries','002_academy_inquiries','003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching','011_notifications','012_payments','013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;
 const a=randomUUID(),b2=randomUUID();await query("INSERT INTO academies(id,name) VALUES($1,'Package academy'),($2,'Other academy')",[a,b2]);const hash=await hashPassword(pw);
 const admin=randomUUID(),coach=randomUUID();
 await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'admin@example.test','Admin',$2,'academy_admin',$3),($4,'coach@example.test','Coach One',$2,'coach',$3)",[admin,hash,a,coach]);
 const u=randomUUID(),pr=randomUUID(),m=randomUUID();
 await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'pl1@example.test','Player 1',$2,'player')",[u,hash]);
 await query("INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,'Player 1')",[pr,u]);
 await query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,'badminton','active',$4,now())",[m,a,pr,admin]);
 const app=createApp(undefined,pool);
 async function login(email:string,portal='workspace'){const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]}
 return{db,app,a,b2,admin,coach,pr,m,login}}

test('packages: admin creates catalog, scopes to own academy, coach reads',async(t)=>{const{app,a,login,db}=await setup();t.after(()=>db.close());
 const ac=await login('admin@example.test','partner');
 const r=await request(app).post('/api/live/packages').set('Origin',origin).set('Cookie',ac).send({name:'3 days a week',day_type:'all',weekly_sessions:3,monthly_sessions:12,preferred_slot:'evening',price_paise:250000});assert.equal(r.status,201,JSON.stringify(r.body));
 const list=await request(app).get('/api/live/packages').set('Cookie',ac);assert.equal(list.body.packages.length,1);assert.equal(list.body.packages[0].academy_id,a);assert.equal(list.body.packages[0].subscribers,0);
 const cc=await login('coach@example.test');
 const clist=await request(app).get('/api/live/packages').set('Cookie',cc);assert.equal(clist.body.packages.length,1);
 const denied=await request(app).post('/api/live/packages').set('Origin',origin).set('Cookie',cc).send({name:'Coach made',day_type:'all',weekly_sessions:2,monthly_sessions:8});assert.equal(denied.status,403)});

test('packages: assign derives fee, one active subscription, usage counts attendance',async(t)=>{const{app,a,coach,pr,m,login,db}=await setup();t.after(()=>db.close());
 const ac=await login('admin@example.test','partner');
 const pk=(await request(app).post('/api/live/packages').set('Origin',origin).set('Cookie',ac).send({name:'Daily',day_type:'all',weekly_sessions:6,monthly_sessions:24,price_paise:300000})).body.id;
 const as1=await request(app).post(`/api/live/memberships/${m}/package`).set('Origin',origin).set('Cookie',ac).send({package_id:pk,start_date:'2026-12-01',renewal_date:'2026-12-31',payment_status:'paid',payment_mode:'upi'});assert.equal(as1.status,201,JSON.stringify(as1.body));
 const read=await request(app).get(`/api/live/memberships/${m}/package`).set('Cookie',ac);assert.equal(read.body.package.fee_amount_paise,300000);assert.equal(read.body.package.payment_status,'paid');assert.equal(read.body.sessions_used,0);
 // mark two sessions inside the term, one outside
 const b=(await request(app).post('/api/live/batches').set('Origin',origin).set('Cookie',ac).send({name:'Batch A',sport:'badminton',coach_id:coach})).body.id;
 await request(app).post(`/api/live/batches/${b}/members`).set('Origin',origin).set('Cookie',ac).send({membership_id:m});
 const cc=await login('coach@example.test');
 for(const d of['2026-12-02','2026-12-03'])await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',cc).send({date:d,slot:'morning',marks:[{profile_id:pr,status:'present'}]});
 await request(app).put(`/api/live/batches/${b}/attendance`).set('Origin',origin).set('Cookie',cc).send({date:'2026-11-28',slot:'morning',marks:[{profile_id:pr,status:'present'}]});
 const read2=await request(app).get(`/api/live/memberships/${m}/package`).set('Cookie',ac);assert.equal(read2.body.sessions_used,2);
 // reassign expires the previous subscription
 const as2=await request(app).post(`/api/live/memberships/${m}/package`).set('Origin',origin).set('Cookie',ac).send({package_id:pk,start_date:'2026-12-15',renewal_date:'2027-01-15'});assert.equal(as2.status,201);
 const count=(await db.query("SELECT count(*)::int AS n FROM player_packages WHERE membership_id=$1 AND status='active'",[m])).rows[0] as {n:number};assert.equal(count.n,1);
 const usage=await request(app).get('/api/live/packages-usage').set('Cookie',ac);assert.equal(usage.body.usage.length,1);assert.equal(usage.body.usage[0].player_name,'Player 1')});

test('packages: cross-academy package assignment refused, validation enforced',async(t)=>{const{app,b2,m,login,db}=await setup();t.after(()=>db.close());
 const ac=await login('admin@example.test','partner');
 const bad=await request(app).post(`/api/live/memberships/${m}/package`).set('Origin',origin).set('Cookie',ac).send({package_id:randomUUID(),start_date:'2026-12-01',renewal_date:'2026-12-31'});assert.equal(bad.status,422);
 const dates=await request(app).post('/api/live/packages').set('Origin',origin).set('Cookie',ac).send({name:'X',day_type:'all',weekly_sessions:3,monthly_sessions:12});
 const flipped=await request(app).post(`/api/live/memberships/${m}/package`).set('Origin',origin).set('Cookie',ac).send({package_id:dates.body.id,start_date:'2026-12-31',renewal_date:'2026-12-01'});assert.equal(flipped.status,422)});
