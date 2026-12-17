// Matchday slice: seeds, manual slot swap, game-by-game scoring, walkover/retired, result notifications.
import {test} from 'node:test';import assert from 'node:assert/strict';import request from 'supertest';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const origin='http://127.0.0.1:5173';const pw='Synthetic-test-only-password';
async function setup(format='single_elimination',playerCount=4){const db=new PGlite();for(const f of ['003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching','011_notifications','012_payments','013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;const a=randomUUID();await query("INSERT INTO academies(id,name) VALUES($1,'Matchday academy')",[a]);const hash=await hashPassword(pw);const admin=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'admin@example.test','Admin',$2,'academy_admin',$3)",[admin,hash,a]);const players:string[]=[];for(let i=0;i<playerCount;i++){const p=randomUUID();players.push(p);await query(`INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')`,[p,`p${i+1}@example.test`,`Player ${i+1}`,hash])}const t=randomUUID();await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status) VALUES($1,$2,$3,'Matchday cup','table_tennis',$4,'published')",[t,a,admin,format]);const entries:string[]=[];for(const p of players){const e=randomUUID();entries.push(e);await query("INSERT INTO tournament_entries(id,tournament_id,player_id,status) VALUES($1,$2,$3,'accepted')",[e,t,p])}const app=createApp(undefined,pool);async function login(email:string,portal='partner'){const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]}return{db,app,a,t,players,entries,login}}

test('seeds: organizers set them, players cannot, duplicates rejected, draw honours seed order',async()=>{const s=await setup('single_elimination',4);try{
 const admin=await s.login('admin@example.test');
 // seed players 1..4
 for(let i=0;i<4;i++){const r=await request(s.app).patch(`/api/live/entries/${s.entries[i]}`).set('Origin',origin).set('Cookie',admin).send({seed:i+1});assert.equal(r.status,200,JSON.stringify(r.body))}
 // duplicate seed rejected
 const dup=await request(s.app).patch(`/api/live/entries/${s.entries[0]}`).set('Origin',origin).set('Cookie',admin).send({seed:2});assert.equal(dup.status,409);assert(dup.body.error.includes('already taken'));
 // a player cannot seed
 const p1=await s.login('p1@example.test','workspace');
 assert.equal((await request(s.app).patch(`/api/live/entries/${s.entries[0]}`).set('Origin',origin).set('Cookie',p1).send({seed:9})).status,403);
 // seed listing comes back on /entries
 const list=(await request(s.app).get('/api/live/entries').set('Cookie',admin)).body.entries;
 assert.equal(list.find((e:{id:string})=>e.id===s.entries[0]).seed,1);
 // draw: bracket of 4 uses seed order 1v4, 2v3
 await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const r1=view.matches.filter((m:{round:number})=>m.round===1).sort((x:{position:number},y:{position:number})=>x.position-y.position);
 assert.equal(r1[0].player_a_name,'Player 1');assert.equal(r1[0].player_b_name,'Player 4','seed 1 meets seed 4');
 assert.equal(r1[1].player_a_name,'Player 2');assert.equal(r1[1].player_b_name,'Player 3');
}finally{await s.db.close()}});

test('swap: first-round slots swap until the first result, byes refused',async()=>{const s=await setup('single_elimination',4);try{
 const admin=await s.login('admin@example.test');
 await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const r1=view.matches.filter((m:{round:number;status:string})=>m.round===1&&m.status==='scheduled');
 const [pA,pB]=[r1[0].player_a_name,r1[1].player_a_name];
 const idOf=(n:string)=>s.players[Number(n.split(' ')[1])-1];
 const sw=await request(s.app).post(`/api/live/tournaments/${s.t}/draw/swap`).set('Origin',origin).set('Cookie',admin).send({player_x:idOf(pA),player_y:idOf(pB)});
 assert.equal(sw.status,200,JSON.stringify(sw.body));
 const after=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const r1b=after.matches.filter((m:{round:number;status:string})=>m.round===1&&m.status==='scheduled');
 assert.equal(r1b[0].player_a_name,pB);assert.equal(r1b[1].player_a_name,pA,'slots exchanged');
 // once a result exists the draw is locked
 const m=r1b[0];
 const score=await request(s.app).post(`/api/live/matches/${m.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:3,score_b:1});
 assert.equal(score.status,200,JSON.stringify(score.body));
 const locked=await request(s.app).post(`/api/live/tournaments/${s.t}/draw/swap`).set('Origin',origin).set('Cookie',admin).send({player_x:idOf(pA),player_y:idOf(pB)});
 assert.equal(locked.status,409);assert(locked.body.error.includes('locked'));
}finally{await s.db.close()}});

test('game-by-game scoring: games decide the winner, tied games and tied knockouts rejected',async()=>{const s=await setup('single_elimination',4);try{
 const admin=await s.login('admin@example.test');
 await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const m=view.matches.find((x:{round:number;status:string})=>x.round===1&&x.status==='scheduled');
 // a tied game is refused
 const tied=await request(s.app).post(`/api/live/matches/${m.id}/score`).set('Origin',origin).set('Cookie',admin).send({sets:[{a:11,b:11}]});
 assert.equal(tied.status,422);assert(tied.body.error.includes('tie'));
 // even games with no winner are refused in a knockout
 const even=await request(s.app).post(`/api/live/matches/${m.id}/score`).set('Origin',origin).set('Cookie',admin).send({sets:[{a:11,b:8},{a:9,b:11}]});
 assert.equal(even.status,422);assert(even.body.error.includes('winner'));
 // 2-1 with per-game scores records games won as the score and advances the winner
 const ok=await request(s.app).post(`/api/live/matches/${m.id}/score`).set('Origin',origin).set('Cookie',admin).send({sets:[{a:11,b:9},{a:8,b:11},{a:11,b:7}]});
 assert.equal(ok.status,200,JSON.stringify(ok.body));
 const after=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const done=after.matches.find((x:{id:string})=>x.id===m.id);
 assert.equal(done.score_a,2);assert.equal(done.score_b,1);assert.equal(done.sets.length,3);assert.equal(done.result_type,'played');
 const final=after.matches.find((x:{round:number})=>x.round===2);
 assert.equal(final.player_a_name,done.winner_name,'winner advanced');
 // both players got a result notification naming the games
 const notes=(await s.db.query("SELECT kind,title,body FROM notifications WHERE kind='match_result' ORDER BY created_at")).rows;
 assert.equal(notes.length,2);assert(notes[0].body.includes('2-1'));assert(notes[0].body.includes('11-9, 8-11, 11-7'));
 // results endpoint carries the sets too
 const res=(await request(s.app).get(`/api/live/tournaments/${s.t}/results`).set('Cookie',admin)).body;
 const rm=res.rounds.flatMap((r:{matches:{sets:{a:number;b:number}[]|null}[]})=>r.matches).find((x:{sets:{a:number;b:number}[]|null})=>x.sets);
 assert.equal(rm.sets[2].b,7);
}finally{await s.db.close()}});

test('walkover and retired: named player advances, honest bodies, champion notification on the final',async()=>{const s=await setup('single_elimination',4);try{
 const admin=await s.login('admin@example.test');
 await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const [m1,m2]=view.matches.filter((x:{round:number;status:string})=>x.round===1&&x.status==='scheduled');
 // walkover needs a named winner
 assert.equal((await request(s.app).post(`/api/live/matches/${m1.id}/score`).set('Origin',origin).set('Cookie',admin).send({result_type:'walkover'})).status,422);
 const wo=await request(s.app).post(`/api/live/matches/${m1.id}/score`).set('Origin',origin).set('Cookie',admin).send({result_type:'walkover',winner_side:'a'});
 assert.equal(wo.status,200,JSON.stringify(wo.body));
 // retired keeps the games already played
 const ret=await request(s.app).post(`/api/live/matches/${m2.id}/score`).set('Origin',origin).set('Cookie',admin).send({result_type:'retired',winner_side:'b',sets:[{a:11,b:6},{a:7,b:11}]});
 assert.equal(ret.status,200,JSON.stringify(ret.body));
 const mid=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const w1=mid.matches.find((x:{id:string})=>x.id===m1.id),w2=mid.matches.find((x:{id:string})=>x.id===m2.id);
 assert.equal(w1.result_type,'walkover');assert.equal(w1.score_a,null,'walkover carries no score');
 assert.equal(w2.result_type,'retired');assert.deepEqual([w2.score_a,w2.score_b],[1,1]);assert.equal(w2.sets.length,2);
 const final=mid.matches.find((x:{round:number})=>x.round===2);
 assert(final.player_a_name&&final.player_b_name,'both qualifiers placed');
 // final decides the champion and notifies every accepted entrant
 const fin=await request(s.app).post(`/api/live/matches/${final.id}/score`).set('Origin',origin).set('Cookie',admin).send({sets:[{a:11,b:5},{a:11,b:5}]});
 assert.equal(fin.status,200,JSON.stringify(fin.body));
 const t=(await s.db.query('SELECT status FROM tournaments WHERE id=$1',[s.t])).rows[0];
 assert.equal(t.status,'completed');
 const champs=(await s.db.query("SELECT body FROM notifications WHERE kind='champion_decided'")).rows;
 assert.equal(champs.length,4,'all four entrants told');assert(champs[0].body.includes('Champion decided'));
 const wob=(await s.db.query("SELECT body FROM notifications WHERE kind='match_result' AND body ILIKE '%Walkover%' LIMIT 1")).rows[0];
 assert(wob,'walkover body recorded');assert(wob.body.includes('goes through'));
 const res=(await request(s.app).get(`/api/live/tournaments/${s.t}/results`).set('Cookie',admin)).body;
 assert(res.champion,'champion reported');
}finally{await s.db.close()}});

test('round robin: drawn games are allowed and split the points',async()=>{const s=await setup('round_robin',3);try{
 const admin=await s.login('admin@example.test');
 await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const m=view.matches.find((x:{status:string})=>x.status==='scheduled');
 const ok=await request(s.app).post(`/api/live/matches/${m.id}/score`).set('Origin',origin).set('Cookie',admin).send({sets:[{a:11,b:8},{a:9,b:11}]});
 assert.equal(ok.status,200,JSON.stringify(ok.body));
 const res=(await request(s.app).get(`/api/live/tournaments/${s.t}/results`).set('Cookie',admin)).body;
 const drawn=res.standings.filter((r:{drawn:number})=>r.drawn===1);
 assert.equal(drawn.length,2,'both take the draw');assert.equal(drawn[0].points,1);
}finally{await s.db.close()}});
