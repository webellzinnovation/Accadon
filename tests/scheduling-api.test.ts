// Scheduling slice: managers set a fixture time and court, players are notified, the public page shows it.
import {test} from 'node:test';import assert from 'node:assert/strict';import request from 'supertest';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const origin='http://127.0.0.1:5173';const pw='Synthetic-test-only-password';
async function setup(format='single_elimination',playerCount=4){const db=new PGlite();for(const f of ['003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching','011_notifications','012_payments','013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;const a=randomUUID();await query("INSERT INTO academies(id,name) VALUES($1,'Fixture academy')",[a]);const hash=await hashPassword(pw);const admin=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'admin@example.test','Admin',$2,'academy_admin',$3)",[admin,hash,a]);const players:string[]=[];for(let i=0;i<playerCount;i++){const p=randomUUID();players.push(p);await query(`INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')`,[p,`p${i+1}@example.test`,`Player ${i+1}`,hash])}const t=randomUUID();await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status) VALUES($1,$2,$3,'Fixture cup','badminton',$4,'published')",[t,a,admin,format]);for(const p of players)await query("INSERT INTO tournament_entries(id,tournament_id,player_id,status) VALUES($1,$2,$3,'accepted')",[randomUUID(),t,p]);const app=createApp(undefined,pool);async function login(email:string,portal='partner'){const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]}return{db,app,a,t,players,login}}
async function drawn(s:Awaited<ReturnType<typeof setup>>,admin:string){await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;return view.matches.find((m:{round:number;status:string})=>m.round===1&&m.status==='scheduled')}

test('schedule: manager sets time and court, workspace and public pages show it, both players notified',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 const m=await drawn(s,admin);
 const r=await request(s.app).patch(`/api/live/matches/${m.id}/schedule`).set('Origin',origin).set('Cookie',admin).send({scheduled_at:'2026-12-12T10:30:00.000Z',court:'Court 2'});
 assert.equal(r.status,200,JSON.stringify(r.body));
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const mine=view.matches.find((x:{id:string})=>x.id===m.id);
 assert(mine.scheduled_at.startsWith('2026-12-12T10:30'));assert.equal(mine.court,'Court 2');
 const pub=(await request(s.app).get(`/api/live/public/tournaments/${s.t}`)).body;
 const pm=pub.matches.find((x:{round:number;position:number})=>x.round===m.round&&x.position===m.position);
 assert(pm.scheduled_at.startsWith('2026-12-12T10:30'));assert.equal(pm.court,'Court 2');
 const notes=await s.db.query("SELECT count(*)::int AS n FROM notifications WHERE kind='match_scheduled'");
 assert.equal(notes.rows[0].n,2,'both players notified');
}finally{await s.db.close()}});

test('schedule: players cannot set it, clearing works',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 const m=await drawn(s,admin);
 const p1=await s.login('p1@example.test','workspace');
 assert.equal((await request(s.app).patch(`/api/live/matches/${m.id}/schedule`).set('Origin',origin).set('Cookie',p1).send({court:'Court 9'})).status,403);
 await request(s.app).patch(`/api/live/matches/${m.id}/schedule`).set('Origin',origin).set('Cookie',admin).send({scheduled_at:'2026-12-12T10:30:00.000Z',court:'Court 2'});
 const clear=await request(s.app).patch(`/api/live/matches/${m.id}/schedule`).set('Origin',origin).set('Cookie',admin).send({scheduled_at:null,court:''});
 assert.equal(clear.status,200,JSON.stringify(clear.body));
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const mine=view.matches.find((x:{id:string})=>x.id===m.id);
 assert.equal(mine.scheduled_at,null);assert.equal(mine.court,'');
}finally{await s.db.close()}});
