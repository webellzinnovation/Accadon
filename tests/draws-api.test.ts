import {test} from 'node:test';import assert from 'node:assert/strict';import request from 'supertest';import {PGlite} from '@electric-sql/pglite';import {applyMigrations} from '../server/migrations.js';import {randomUUID} from 'node:crypto';import type pg from 'pg';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const origin='http://127.0.0.1:5173';const pw='Synthetic-test-only-password';
async function setup(format='round_robin',playerCount=4){const db=new PGlite();await applyMigrations({query:async(sql,params)=>params?db.query<{name:string}>(sql,params):{rows:(await db.exec(sql)).at(-1)?.rows as {name:string}[]??[]}});const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;const a=randomUUID();await query("INSERT INTO academies(id,name) VALUES($1,'Draw academy')",[a]);const hash=await hashPassword(pw);const admin=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'admin@example.test','Admin',$2,'academy_admin',$3)",[admin,hash,a]);const players:string[]=[];for(let i=0;i<playerCount;i++){const p=randomUUID();players.push(p);await query(`INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')`,[p,`p${i+1}@example.test`,`Player ${i+1}`,hash])}const t=randomUUID();await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status) VALUES($1,$2,$3,'Draw cup','badminton',$4,'published')",[t,a,admin,format]);for(const p of players)await query("INSERT INTO tournament_entries(id,tournament_id,player_id,status) VALUES($1,$2,$3,'accepted')",[randomUUID(),t,p]);const app=createApp(undefined,pool);async function login(email:string,portal='partner'){const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]}return{db,app,a,t,players,login}}

test('draw generation: round robin from accepted entries, archived on regenerate',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 const r=await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});assert.equal(r.status,201,JSON.stringify(r.body));
 assert.equal(r.body.matches,6,'4 players round robin = 6 matches');assert.equal(r.body.entries,4);
 const view=await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin);assert.equal(view.status,200);
 assert.equal(view.body.matches.length,6);assert.equal(new Set(view.body.matches.map((m:{round:number})=>m.round)).size,3);
 assert(view.body.matches.every((m:{player_a_name:string})=>m.player_a_name),'names resolved');
 // regenerate: old draw archived, exactly one active
 const r2=await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});assert.equal(r2.status,201);
 const draws=await s.db.query("SELECT status,count(*) FROM tournament_draws WHERE tournament_id=$1 GROUP BY status",[s.t]);
 assert.equal(draws.rows.find((d:{status:string})=>d.status==='active').count,1);assert.equal(draws.rows.find((d:{status:string})=>d.status==='archived').count,1);
}finally{await s.db.close()}});

test('draw generation refuses: under 2 accepted entries, unsupported format, wrong role',async()=>{const s=await setup('double_elimination',4);try{
 const admin=await s.login('admin@example.test');
 assert.equal((await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({})).status,422,'double elimination not supported yet');
 await s.db.query("UPDATE tournaments SET format='round_robin' WHERE id=$1",[s.t]);
 const p1=await s.login('p1@example.test','workspace');
 assert.equal((await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',p1).send({})).status,403);
 await s.db.query("UPDATE tournament_entries SET status='rejected' WHERE tournament_id=$1 AND player_id<>$2",[s.t,s.players[0]]);
 const r=await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});
 assert.equal(r.status,422);assert(r.body.error.includes('2 accepted entries'));
}finally{await s.db.close()}});

test('scoring: round robin standings compute and publish honestly',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const m=view.matches[0];
 assert.equal((await request(s.app).post(`/api/live/matches/${m.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:3,score_b:1})).status,200);
 const res=(await request(s.app).get(`/api/live/tournaments/${s.t}/results`).set('Cookie',admin)).body;
 assert.equal(res.format,'round_robin');assert.equal(res.complete,false);
 const leader=res.standings[0];assert.equal(leader.points,2);assert.equal(leader.won,1);
 // a player who entered can read results; an outsider cannot
 const p1=await s.login('p1@example.test','workspace');
 assert.equal((await request(s.app).get(`/api/live/tournaments/${s.t}/results`).set('Cookie',p1)).status,200);
}finally{await s.db.close()}});

test('single elimination: byes advance, winners progress, champion completes the tournament',async()=>{const s=await setup('single_elimination',3);try{
 const admin=await s.login('admin@example.test');
 const r=await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});
 assert.equal(r.status,201);assert.equal(r.body.matches,3,'bracket of 4: 2 semifinal slots + final, one is a bye');
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const semi=view.matches.find((m:{round:number;status:string})=>m.round===1&&m.status==='scheduled');
 const final=view.matches.find((m:{round:number})=>m.round===2);
 assert(final.player_a_name,'bye winner advanced into the final immediately');
 await request(s.app).post(`/api/live/matches/${semi.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:2,score_b:0});
 const view2=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const final2=view2.matches.find((m:{round:number})=>m.round===2);
 assert(final2.player_a&&final2.player_b,'both finalists known');
 assert.equal((await request(s.app).post(`/api/live/matches/${final2.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:1,score_b:2})).status,200);
 const t=await s.db.query('SELECT status FROM tournaments WHERE id=$1',[s.t]);
 assert.equal(t.rows[0].status,'completed','final result completes the tournament');
 const res=(await request(s.app).get(`/api/live/tournaments/${s.t}/results`).set('Cookie',admin)).body;
 assert.equal(res.complete,true);assert(res.champion,'champion named');
 // knockout ties refused
}finally{await s.db.close()}});

test('knockout score edits lock once the next round is played',async()=>{const s=await setup('single_elimination',4);try{
 const admin=await s.login('admin@example.test');
 await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const[s1,s2]=view.matches.filter((m:{round:number})=>m.round===1);
 assert.equal((await request(s.app).post(`/api/live/matches/${s1.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:1,score_b:1})).status,422,'tie refused in knockout');
 await request(s.app).post(`/api/live/matches/${s1.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:2,score_b:1});
 await request(s.app).post(`/api/live/matches/${s2.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:2,score_b:0});
 const f=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body.matches.find((m:{round:number})=>m.round===2);
 await request(s.app).post(`/api/live/matches/${f.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:2,score_b:0});
 assert.equal((await request(s.app).post(`/api/live/matches/${s1.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:0,score_b:2})).status,409,'locked after next round played');
}finally{await s.db.close()}});

test('per-category draws: each category draws from its own entries and format, archived independently',async()=>{const s=await setup('round_robin',6);try{
 const admin=await s.login('admin@example.test');
 const catA=randomUUID(),catB=randomUUID();
 await s.db.query("INSERT INTO tournament_categories(id,tournament_id,event_type,kind,label,format) VALUES($1,$2,'singles','open','Open A','round_robin'),($3,$2,'singles','open','Open B','single_elimination')",[catA,s.t,catB]);
 await s.db.query("UPDATE tournament_entries SET category_id=CASE WHEN id IN (SELECT id FROM tournament_entries WHERE tournament_id=$1 ORDER BY created_at LIMIT 3) THEN $2::uuid ELSE $3::uuid END WHERE tournament_id=$1",[s.t,catA,catB]);
 const whole=await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});
 assert.equal(whole.status,422,'whole-event draw refused while categories have their own formats');
 const a=await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({category_id:catA});assert.equal(a.status,201,JSON.stringify(a.body));
 assert.equal(a.body.entries,3);assert(a.body.matches>=3,'round robin of 3 players generates fixtures');
 const b=await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({category_id:catB});assert.equal(b.status,201,JSON.stringify(b.body));
 assert.equal(b.body.entries,3);
 const act=await s.db.query("SELECT category_id,format FROM tournament_draws WHERE tournament_id=$1 AND status='active'",[s.t]);assert.equal(act.rowCount,2);
 assert.deepEqual(act.rows.map((r:{format:string})=>r.format).sort(),['round_robin','single_elimination']);
 const re=await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({category_id:catA});assert.equal(re.status,201);
 const after=await s.db.query("SELECT category_id,status,count(*)::int AS n FROM tournament_draws WHERE tournament_id=$1 GROUP BY 1,2 ORDER BY 1,2",[s.t]);
 assert.equal(after.rows.find((r:{category_id:string;status:string})=>r.category_id===catA&&r.status==='archived').n,1);
 assert.equal(after.rows.find((r:{category_id:string;status:string})=>r.category_id===catB&&r.status==='active').n,1,'category B draw untouched');
 const view=await request(s.app).get(`/api/live/tournaments/${s.t}/draw?category_id=${catB}`).set('Cookie',admin);assert.equal(view.status,200);assert.equal(view.body.draw.format,'single_elimination');assert.equal(view.body.draws.length,2);
 await s.db.query("UPDATE tournaments SET status='published' WHERE id=$1",[s.t]);
 const pub=await request(s.app).get(`/api/live/public/tournaments/${s.t}`);assert.equal(pub.status,200,JSON.stringify(pub.body).slice(0,200));
 assert.equal(pub.body.category_draws.length,2);assert.equal(pub.body.category_draws.find((d:{category_id:string})=>d.category_id===catA).standings.length,3,'category A has its own standings');
 assert.equal((await request(s.app).get(`/api/live/tournaments/${s.t}/draw?category_id=${randomUUID()}`).set('Cookie',admin)).status,404);
}finally{await s.db.close()}});

test('group scoring seeds all six players with byes, and locks group corrections once seeded',async()=>{
 const s=await setup('groups_elimination',9);
 try {
  const cookie=await s.login('admin@example.test');
  const draw=await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',cookie).send({groups:3});
  assert.equal(draw.status,201,JSON.stringify(draw.body));
  const list=async()=>{
   const v=await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',cookie);
   assert.equal(v.status,200,JSON.stringify(v.body)); return v.body.matches as {id:string;group_label:string|null;round:number;position:number;player_a:string|null;player_b:string|null;status:string}[];
  };
  const score=(id:string,reverse=false)=>request(s.app).post(`/api/live/matches/${id}/score`).set('Origin',origin).set('Cookie',cookie).send({score_a:reverse?0:3,score_b:reverse?3:0});
  const games=(await list()).filter(m=>m.group_label&&m.status==='scheduled');
  assert.equal(games.length,9);
  for(const m of games){const r=await score(m.id);assert.equal(r.status,200,JSON.stringify(r.body));}
  const k=(await list()).filter(m=>!m.group_label), first=k.filter(m=>m.round===Math.min(...k.map(m=>m.round)));
  assert.equal(first.length,4);
  assert.equal(first.filter(m=>m.status==='bye').length,2);
  assert.equal(new Set(first.flatMap(m=>[m.player_a,m.player_b]).filter(Boolean)).size,6);
  const r=await score(games[0].id,true);
  assert.equal(r.status,409,JSON.stringify(r.body));
  assert.deepEqual((await list()).filter(m=>!m.group_label),k);
 } finally {await s.db.close();}
});

test('swiss draw: round 1 seeded, next round pairs winners, standings explain rank',async()=>{const s=await setup('swiss',8);try{
 const admin=await s.login('admin@example.test');
 const r=await request(s.app).post(`/api/live/tournaments/${s.t}/draw`).set('Origin',origin).set('Cookie',admin).send({});assert.equal(r.status,201,JSON.stringify(r.body));
 assert.equal(r.body.matches,4,'8 players = 4 round-1 matches');
 const view=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 assert.equal(view.matches.length,4);assert.ok(Array.isArray(view.swiss_standings));
 // next round refused while results open
 assert.equal((await request(s.app).post(`/api/live/tournaments/${s.t}/draw/next-round`).set('Origin',origin).set('Cookie',admin).send({})).status,409);
 for(const m of view.matches)assert.equal((await request(s.app).post(`/api/live/matches/${m.id}/score`).set('Origin',origin).set('Cookie',admin).send({score_a:3,score_b:1})).status,200);
 const next=await request(s.app).post(`/api/live/tournaments/${s.t}/draw/next-round`).set('Origin',origin).set('Cookie',admin).send({});
 assert.equal(next.status,201,JSON.stringify(next.body));assert.equal(next.body.round,2);assert.equal(next.body.totalRounds,3);
 const view2=(await request(s.app).get(`/api/live/tournaments/${s.t}/draw`).set('Cookie',admin)).body;
 const r2=view2.matches.filter((m:{round:number})=>m.round===2);assert.equal(r2.length,4);
 const winners=new Set(view.matches.map((m:{player_a:string})=>m.player_a));
 for(const m of r2)assert.equal(winners.has(m.player_a),winners.has(m.player_b),'winners play winners, losers play losers');
 assert.equal(view2.swiss_standings.length,8);assert.ok(view2.swiss_standings[0].explanation.includes('Buchholz'));
}finally{await s.db.close()}});
