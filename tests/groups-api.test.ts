// Groups + elimination: snake-seeded groups, round robin inside each group,
// top two per group advance to a knockout bracket seeded when the group stage completes.
import {test} from 'node:test';import assert from 'node:assert/strict';import request from 'supertest';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const origin='http://127.0.0.1:5173';const pw='Synthetic-test-only-password';
async function setup(playerCount=8){const db=new PGlite();for(const f of ['003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching','011_notifications','012_payments','013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;const a=randomUUID();await query("INSERT INTO academies(id,name) VALUES($1,'Groups academy')",[a]);const hash=await hashPassword(pw);const admin=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'admin@example.test','Admin',$2,'academy_admin',$3)",[admin,hash,a]);const players:string[]=[];for(let i=0;i<playerCount;i++){const p=randomUUID();players.push(p);await query(`INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')`,[p,`p${i+1}@example.test`,`Player ${i+1}`,hash])}const t=randomUUID();await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status) VALUES($1,$2,$3,'Groups cup','badminton','groups_elimination','published')",[t,a,admin]);for(const p of players)await query("INSERT INTO tournament_entries(id,tournament_id,player_id,status) VALUES($1,$2,$3,'accepted')",[randomUUID(),t,p]);const app=createApp(undefined,pool);async function login(email:string,portal='partner'){const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]}return{db,app,a,t,players,login}}

test('groups: draw builds two snake groups plus an empty knockout, group stage completes into the bracket',async()=>{const s=await setup(8);try{
 const admin=await s.login('admin@example.test');
 const gen=await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({groups:2});
 assert.equal(gen.status,201,JSON.stringify(gen.body));
 let view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const group=view.matches.filter((m:{group_label:string|null})=>m.group_label);
 const ko=view.matches.filter((m:{group_label:string|null})=>!m.group_label);
 assert.equal(group.length,12,'two groups of 4 play 6 matches each');
 assert.deepEqual([...new Set(group.map((m:{group_label:string})=>m.group_label))].sort(),['A','B']);
 assert.equal(ko.length,3,'SF x2 + F, TBD until the group stage completes');
 assert(ko.every((m:{player_a:string|null})=>m.player_a===null));
 // group A contains players 1,4,5,8 (snake seeding over entry order)
 const ga=group.filter((m:{group_label:string})=>m.group_label==='A');
 const names=new Set(ga.flatMap((m:{player_a_name:string|null;player_b_name:string|null})=>[m.player_a_name,m.player_b_name]));
 assert.deepEqual([...names].sort(),['Player 1','Player 4','Player 5','Player 8']);
 // play every group match: the higher player number wins 2-0
 const num=(n:string)=>Number(n.split(' ')[1]);
 for(const m of group){const aWins=num(m.player_a_name)>num(m.player_b_name);
  const r=await request(s.app).post(`/api/live/matches/${m.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:aWins?2:0,score_b:aWins?0:2});
  assert.equal(r.status,200,JSON.stringify(r.body));}
 view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const sf=view.matches.filter((m:{group_label:string|null;round:number})=>!m.group_label&&m.round===4).sort((x:{position:number},y:{position:number})=>x.position-y.position);
 assert.equal(sf.length,2);
 assert(sf[0].player_a_name&&sf[0].player_b_name,'bracket seeded');
 assert.equal(sf[0].player_a_name,'Player 8','A winner meets B runner-up');
 assert.equal(sf[0].player_b_name,'Player 6');
 assert.equal(sf[1].player_a_name,'Player 7','B winner meets A runner-up');
 assert.equal(sf[1].player_b_name,'Player 5');
 // league tables: per-group standings on the workspace results and the public page
 const res=(await request(s.app).get(`/api/live/tournaments/${s.t}/results`).set('Cookie',admin)).body;
 assert.equal(res.groups.length,2);
 const tga=res.groups.find((g:{group:string})=>g.group==='A');
 assert.equal(tga.rows[0].name,'Player 8');assert.equal(tga.rows[0].points,6);assert.equal(tga.rows[0].won,3);
 assert.equal(tga.rows[0].score_for-tga.rows[0].score_against,6,'game difference tracked');
 assert.equal(tga.rows[3].name,'Player 1');
 const pub=(await request(s.app).get(`/api/live/public/tournaments/${s.t}`)).body;
 assert.equal(pub.groups.length,2);
 assert.equal(pub.groups.find((g:{group:string})=>g.group==='B').rows[0].name,'Player 7');
}finally{await s.db.close()}});

test('groups: knockout draw refused in group matches, allowed draw in round robin stays allowed',async()=>{const s=await setup(8);try{
 const admin=await s.login('admin@example.test');
 await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({groups:2});
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const gm=view.matches.find((m:{group_label:string|null})=>m.group_label==='A');
 const tie=await request(s.app).post(`/api/live/matches/${gm.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:1,score_b:1});
 assert.equal(tie.status,200,'group matches may end level');
}finally{await s.db.close()}});
