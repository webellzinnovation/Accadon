import {test} from 'node:test';import assert from 'node:assert/strict';import request from 'supertest';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const origin='http://127.0.0.1:5173';const pw='Synthetic-test-only-password';
async function setup(format='round_robin',status='published'){const db=new PGlite();for(const f of ['003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching','011_notifications','012_payments','013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;const a=randomUUID();await query("INSERT INTO academies(id,name) VALUES($1,'Public page academy')",[a]);const hash=await hashPassword(pw);const admin=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'admin@example.test','Admin',$2,'academy_admin',$3)",[admin,hash,a]);const players:string[]=[];for(let i=0;i<4;i++){const p=randomUUID();players.push(p);await query(`INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')`,[p,`p${i+1}@example.test`,`Player ${i+1}`,hash])}const t=randomUUID();await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,entry_scope) VALUES($1,$2,$3,'Public cup','badminton',$4,$5,'open')",[t,a,admin,format,status]);for(const p of players)await query("INSERT INTO tournament_entries(id,tournament_id,player_id,status) VALUES($1,$2,$3,'accepted')",[randomUUID(),t,p]);const app=createApp(undefined,pool);async function login(email:string,portal='partner'){const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]}return{db,app,a,t,players,login}}

test('public tournament page: published event readable without login, with draw and standings',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 // before a draw: honest not-drawn state, still public
 const pre=await request(s.app).get(`/api/live/public/tournaments/${s.t}`);
 assert.equal(pre.status,200);assert.equal(pre.body.drawn,false);assert.deepEqual(pre.body.matches,[]);
 assert.equal(pre.body.tournament.name,'Public cup');assert.equal(pre.body.tournament.organizer_name,'Public page academy');
 // generate and score
 await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 await request(s.app).post(`/api/live/matches/${view.matches[0].id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:3,score_b:1});
 // public read, no cookie at all
 const pub=await request(s.app).get(`/api/live/public/tournaments/${s.t}`);
 assert.equal(pub.status,200,JSON.stringify(pub.body));
 assert.equal(pub.body.drawn,true);assert.equal(pub.body.format,'round_robin');
 assert.equal(pub.body.matches.length,6);
 const scored=pub.body.matches.find((m:{score_a:number|null})=>m.score_a!==null);
 assert(scored&&scored.winner_name,'scored match exposes winner name');
 assert.equal(pub.body.standings[0].points,2);
 // no private fields leak
 const raw=JSON.stringify(pub.body);
 for(const field of ['password_hash','@example.test','token','account_id','entry_id'])assert(!raw.includes(field),`leaks ${field}`);
 for(const m of pub.body.matches)for(const k of Object.keys(m))assert(!['player_a','player_b','winner_id','id'].includes(k),`match leaks ${k}`);
}finally{await s.db.close()}});

test('public tournament page: drafts, cancelled and unknown ids stay hidden',async()=>{const s=await setup('round_robin','draft');try{
 assert.equal((await request(s.app).get(`/api/live/public/tournaments/${s.t}`)).status,404,'draft hidden');
 await s.db.query("UPDATE tournaments SET status='cancelled' WHERE id=$1",[s.t]);
 assert.equal((await request(s.app).get(`/api/live/public/tournaments/${s.t}`)).status,404,'cancelled hidden');
 assert.equal((await request(s.app).get(`/api/live/public/tournaments/${randomUUID()}`)).status,404,'unknown hidden');
 assert.equal((await request(s.app).get('/api/live/public/tournaments/not-a-uuid')).status,422);
}finally{await s.db.close()}});

test('public tournament page: single elimination bracket and champion',async()=>{const s=await setup('single_elimination','completed');try{
 const admin=await s.login('admin@example.test');
 await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 // play semis then final
 for(const m of view.matches.filter((x:{round:number})=>x.round===1))await request(s.app).post(`/api/live/matches/${m.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:3,score_b:0});
 const mid=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const final=mid.matches.find((x:{round:number})=>x.round===2);
 await request(s.app).post(`/api/live/matches/${final.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:3,score_b:2});
 const pub=await request(s.app).get(`/api/live/public/tournaments/${s.t}`);
 assert.equal(pub.status,200);assert.equal(pub.body.format,'single_elimination');
 assert(pub.body.champion,'champion published');
 assert.equal(pub.body.matches.length,3);
 assert.equal(pub.body.tournament.status,'completed');
}finally{await s.db.close()}});
