// Creation slice: series, registration window, categories with fees and caps.
import {test} from 'node:test';import assert from 'node:assert/strict';import request from 'supertest';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
import {MIGRATIONS} from './migrations.js';
const origin='http://127.0.0.1:5173';const pw='Synthetic-test-only-password';
async function setup(){const db=new PGlite();for(const f of MIGRATIONS)await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;const a=randomUUID();await query("INSERT INTO academies(id,name,published) VALUES($1,'Creation academy',true)",[a]);const hash=await hashPassword(pw);const admin=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'admin@example.test','Admin',$2,'academy_admin',$3)",[admin,hash,a]);const players:string[]=[];for(let i=0;i<4;i++){const p=randomUUID();players.push(p);await query(`INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')`,[p,`p${i+1}@example.test`,`Player ${i+1}`,hash]);const pr=randomUUID();await query("INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,$3)",[pr,p,`Player ${i+1}`])}const app=createApp(undefined,pool);async function login(email:string,portal='partner'){const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]}return{db,app,a,admin,players,login}}

test('series: create, list scoped to the organizer, attach a tournament',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 const mk=await request(s.app).post('/api/live/series').set('Origin',origin).set('Cookie',admin).send({name:'State Ranking 2026',sport:'table_tennis',ranking_standard:'State association points',points:[{rank:1,points:100},{rank:2,points:60}]});
 assert.equal(mk.status,201,JSON.stringify(mk.body));
 const list=(await request(s.app).get('/api/live/series').set('Cookie',admin)).body;
 assert.equal(list.series.length,1);assert.equal(list.series[0].name,'State Ranking 2026');
 const t=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'Pune leg',sport:'table_tennis',format:'groups_elimination',status:'draft',venue:'Hall A',starts_on:null,academy_id:s.a,series_id:mk.body.id});
 assert.equal(t.status,201,JSON.stringify(t.body));
 const after=(await request(s.app).get('/api/live/series').set('Cookie',admin)).body;
 assert.equal(after.series[0].events,1);
 const alien=randomUUID();await s.db.query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'org2@example.test','Other',$2,'organizer')",[alien,await hashPassword(pw)]);
 const s2=await s.db.query("INSERT INTO tournament_series(id,owner_id,name,sport) VALUES($1,$2,'Other series','table_tennis') RETURNING id",[randomUUID(),alien]);
 const bad=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'Bad leg',sport:'table_tennis',format:'round_robin',status:'draft',venue:'',starts_on:null,academy_id:s.a,series_id:s2.rows[0].id});
 assert.equal(bad.status,403);
}finally{await s.db.close()}});

test('dates: end before start, registration close after start both refused',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 const base={name:'Date check',sport:'badminton',format:'round_robin',status:'draft',venue:'',academy_id:s.a};
 const r1=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({...base,starts_on:'2026-12-12',ends_on:'2026-12-11'});
 assert.equal(r1.status,422);assert(r1.body.error.includes('end date'));
 const r2=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({...base,starts_on:'2026-12-12',registration_closes:'2026-12-13'});
 assert.equal(r2.status,422);assert(r2.body.error.includes('Registration'));
 const ok=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({...base,starts_on:'2026-12-12',ends_on:'2026-12-14',registration_opens:'2026-11-01',registration_closes:'2026-12-10'});
 assert.equal(ok.status,201,JSON.stringify(ok.body));
}finally{await s.db.close()}});

test('categories: saved with the event, listed, bad age range refused',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 const mk=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'Cat cup',sport:'table_tennis',format:'single_elimination',status:'draft',venue:'',starts_on:null,academy_id:s.a,categories:[{kind:'age',label:'Under 13 Boys',max_age:12,gender:'male'},{kind:'open',label:'Open Singles',fee_paise:50000,max_entries:16}]});
 assert.equal(mk.status,201,JSON.stringify(mk.body));
 const list=(await request(s.app).get(`/api/live/tournaments/${mk.body.id}/categories`).set('Cookie',admin)).body;
 assert.equal(list.categories.length,2);
 assert.equal(list.categories[0].label,'Under 13 Boys');assert.equal(list.categories[1].max_entries,16);
 const bad=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'Bad cat',sport:'table_tennis',format:'round_robin',status:'draft',venue:'',starts_on:null,academy_id:s.a,categories:[{kind:'age',label:'Broken',min_age:15,max_age:10}]});
 assert.equal(bad.status,422);
}finally{await s.db.close()}});

test('doubles: partner name required and stored',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 const mk=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'Doubles cup',sport:'badminton',format:'groups_elimination',status:'published',venue:'',starts_on:null,academy_id:s.a,categories:[{event_type:'doubles',kind:'open',label:'Open Doubles'}]});
 assert.equal(mk.status,201,JSON.stringify(mk.body));
 const cats=(await request(s.app).get(`/api/live/tournaments/${mk.body.id}/categories`).set('Cookie',admin)).body.categories;
 assert.equal(cats[0].event_type,'doubles');
 const p1=await s.login('p1@example.test','workspace');
 const noPartner=await request(s.app).post('/api/live/entries').set('Origin',origin).set('Cookie',p1).send({tournament_id:mk.body.id,category_id:cats[0].id});
 assert.equal(noPartner.status,422);assert(noPartner.body.error.includes('partner'));
 const ok=await request(s.app).post('/api/live/entries').set('Origin',origin).set('Cookie',p1).send({tournament_id:mk.body.id,category_id:cats[0].id,partner_name:'Player 2'});
 assert.equal(ok.status,201,JSON.stringify(ok.body));
 const row=await s.db.query('SELECT partner_name FROM tournament_entries WHERE id=$1',[ok.body.id]);
 assert.equal(row.rows[0].partner_name,'Player 2');
 // pair display: accept + three more doubles entries, draw, public group view shows pairs
 await s.db.query("UPDATE tournament_entries SET status='accepted' WHERE id=$1",[ok.body.id]);
 const profs=(await s.db.query('SELECT id,display_name,account_id FROM player_profiles ORDER BY display_name')).rows;
 for(const pr of profs.slice(1))await s.db.query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,category_id,partner_name,status) VALUES($1,$2,$3,$4,$5,$6,'accepted')",[randomUUID(),mk.body.id,pr.account_id,pr.id,cats[0].id,'Partner of '+pr.display_name]);
 const gen=await request(s.app).post(`/api/live/tournaments/${mk.body.id}/draw`).set('Origin',origin).set('Cookie',admin).send({category_id:cats[0].id,groups:2});
 assert.equal(gen.status,201,JSON.stringify(gen.body));
 const pub=(await request(s.app).get(`/api/live/public/tournaments/${mk.body.id}`)).body;
 const names=JSON.stringify(pub.category_draws);
 assert(names.includes('Player 1 / Player 2'),names);
 assert(names.includes('Partner of Player 3'),names);
}finally{await s.db.close()}});

test('registration: window enforced, category required, cap enforced',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 const mk=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'Reg cup',sport:'badminton',format:'round_robin',status:'published',venue:'',starts_on:null,academy_id:s.a,entry_fee_paise:0,registration_opens:'2020-01-01',registration_closes:'2999-01-01',categories:[{kind:'open',label:'Open A',max_entries:2,fee_paise:10000},{kind:'open',label:'Open B'}]});
 assert.equal(mk.status,201,JSON.stringify(mk.body));
 const tid=mk.body.id;
 const cats=(await request(s.app).get(`/api/live/tournaments/${tid}/categories`).set('Cookie',admin)).body.categories;
 const catA=cats.find((c:{label:string})=>c.label==='Open A');
 const p1=await s.login('p1@example.test','workspace');
 const noCat=await request(s.app).post('/api/live/entries').set('Origin',origin).set('Cookie',p1).send({tournament_id:tid});
 assert.equal(noCat.status,422);assert(noCat.body.error.includes('category'));
 const ok=await request(s.app).post('/api/live/entries').set('Origin',origin).set('Cookie',p1).send({tournament_id:tid,category_id:catA.id});
 assert.equal(ok.status,201,JSON.stringify(ok.body));
 const p2=await s.login('p2@example.test','workspace');
 assert.equal((await request(s.app).post('/api/live/entries').set('Origin',origin).set('Cookie',p2).send({tournament_id:tid,category_id:catA.id})).status,201);
 const p3=await s.login('p3@example.test','workspace');
 const full=await request(s.app).post('/api/live/entries').set('Origin',origin).set('Cookie',p3).send({tournament_id:tid,category_id:catA.id});
 assert.equal(full.status,409);assert(full.body.error.includes('full'));
 const closed=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'Closed cup',sport:'badminton',format:'round_robin',status:'published',venue:'',starts_on:null,academy_id:s.a,registration_closes:'2020-01-01'});
 assert(closed.status===201||closed.status===402,'created or plan-capped');
 if(closed.status===201){const late=await request(s.app).post('/api/live/entries').set('Origin',origin).set('Cookie',p3).send({tournament_id:closed.body.id});
  assert.equal(late.status,409);assert(late.body.error.includes('closed'))}
}finally{await s.db.close()}});

test('prizes: category and event prizes saved, listed, shown publicly; invalid refused',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
 const bad=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'Bad prize',sport:'badminton',format:'round_robin',status:'draft',venue:'',academy_id:s.a,categories:[{kind:'open',label:'Open Singles',prizes:[{position:'winner',kind:'cash'}]}]});
 assert.equal(bad.status,422,'cash prize without an amount is refused');
 const mk=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'Prize cup',sport:'badminton',format:'round_robin',status:'published',venue:'',starts_on:null,academy_id:s.a,prizes:[{position:'winner',kind:'cup',image:png}],categories:[{kind:'age',label:'Under 15 Boys',max_age:14,gender:'male',prizes:[{position:'winner',kind:'cash',amount_paise:500000},{position:'runner_up',kind:'medal',image:png}]}]});
 assert.equal(mk.status,201,JSON.stringify(mk.body));
 const list=(await request(s.app).get('/api/live/tournaments/'+mk.body.id+'/categories').set('Cookie',admin)).body;
 assert.equal(list.categories[0].prizes.length,2);assert.equal(list.categories[0].prizes[0].amount_paise,500000);assert.equal(list.categories[0].prizes[1].image,png);
 assert.equal(list.tournament_prizes.length,1);assert.equal(list.tournament_prizes[0].kind,'cup');
 const pub=(await request(s.app).get('/api/live/public/tournaments/'+mk.body.id)).body;
 assert.equal(pub.categories[0].prizes.length,2,'public page carries category prizes');
 assert.equal(pub.tournament_prizes.length,1,'public page carries event prizes');
 const upd=await request(s.app).put('/api/live/tournaments/'+mk.body.id).set('Origin',origin).set('Cookie',admin).send({name:'Prize cup',sport:'badminton',format:'round_robin',status:'draft',venue:'',starts_on:null,academy_id:s.a,categories:[{kind:'open',label:'Open Singles'}]});
 assert.equal(upd.status,200,JSON.stringify(upd.body));
 const after=(await request(s.app).get('/api/live/tournaments/'+mk.body.id+'/categories').set('Cookie',admin)).body;
 assert.equal(after.categories[0].prizes.length,0);assert.equal(after.tournament_prizes.length,0);
}finally{await s.db.close()}});

test('category format: stored and validated; format override blocks tournament-wide draw',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 const bad=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'Bad fmt',sport:'badminton',format:'round_robin',status:'draft',venue:'',academy_id:s.a,categories:[{kind:'open',label:'Open',format:'ladder'}]});
 assert.equal(bad.status,422,'unknown category format is refused');
 const mk=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'Fmt cup',sport:'badminton',format:'single_elimination',status:'published',venue:'',starts_on:null,academy_id:s.a,categories:[{kind:'open',label:'Open Singles',format:'round_robin'}]});
 assert.equal(mk.status,201,JSON.stringify(mk.body));
 const list=(await request(s.app).get('/api/live/tournaments/'+mk.body.id+'/categories').set('Cookie',admin)).body;
 assert.equal(list.categories[0].format,'round_robin','category format stored');
 for(const p of s.players)await s.db.query("INSERT INTO tournament_entries(id,tournament_id,player_id,status) VALUES($1,$2,$3,'accepted')",[randomUUID(),mk.body.id,p]);
 const draw=await request(s.app).post('/api/live/tournaments/'+mk.body.id+'/draw').set('Origin',origin).set('Cookie',admin).send({});
 assert.equal(draw.status,422);assert(draw.body.error.includes('own format'),JSON.stringify(draw.body));
}finally{await s.db.close()}});
