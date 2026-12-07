// Creation slice: series, registration window, categories with fees and caps.
import {test} from 'node:test';import assert from 'node:assert/strict';import request from 'supertest';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const origin='http://127.0.0.1:5173';const pw='Synthetic-test-only-password';
async function setup(){const db=new PGlite();for(const f of ['003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching','011_notifications','012_payments','013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','026_prize_cup_cash'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;const a=randomUUID();await query("INSERT INTO academies(id,name,published) VALUES($1,'Creation academy',true)",[a]);const hash=await hashPassword(pw);const admin=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'admin@example.test','Admin',$2,'academy_admin',$3)",[admin,hash,a]);const players:string[]=[];for(let i=0;i<4;i++){const p=randomUUID();players.push(p);await query(`INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')`,[p,`p${i+1}@example.test`,`Player ${i+1}`,hash]);const pr=randomUUID();await query("INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,$3)",[pr,p,`Player ${i+1}`])}const app=createApp(undefined,pool);async function login(email:string,portal='partner'){const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]}return{db,app,a,admin,players,login}}

test('cup_cash prize: saves amount and optional image, needs an amount',async()=>{const s=await setup();try{
 const admin=await s.login('admin@example.test');
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
 const mk=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'Cup cash cup',sport:'badminton',format:'round_robin',status:'published',venue:'',starts_on:null,academy_id:s.a,prizes:[{position:'winner',kind:'cup_cash',amount_paise:250000,image:png}],categories:[{kind:'open',label:'Open Singles',prizes:[{position:'winner',kind:'cup_cash',amount_paise:100000}]}]});
 assert.equal(mk.status,201,JSON.stringify(mk.body));
 const list=(await request(s.app).get('/api/live/tournaments/'+mk.body.id+'/categories').set('Cookie',admin)).body;
 const ep=list.tournament_prizes[0];
 assert.equal(ep.kind,'cup_cash');assert.equal(ep.amount_paise,250000);assert.ok(ep.image);
 const cp=list.categories[0].prizes[0];
 assert.equal(cp.kind,'cup_cash');assert.equal(cp.amount_paise,100000);
 const cm=list.categories[0].prizes;
 const cmk=await request(s.app).put('/api/live/tournaments/'+mk.body.id).set('Origin',origin).set('Cookie',admin).send({name:'Cup cash cup',sport:'badminton',format:'round_robin',status:'draft',venue:'',starts_on:null,academy_id:s.a,prizes:[{position:'winner',kind:'cup_medal',image:png}],categories:[{kind:'open',label:'Open Singles'}]});
 assert.equal(cmk.status,200,JSON.stringify(cmk.body));
 const list2=(await request(s.app).get('/api/live/tournaments/'+mk.body.id+'/categories').set('Cookie',admin)).body;
 assert.equal(list2.tournament_prizes[0].kind,'cup_medal');assert.ok(list2.tournament_prizes[0].image);assert.equal(list2.tournament_prizes[0].amount_paise,null);
 const noAmount=await request(s.app).post('/api/live/tournaments').set('Origin',origin).set('Cookie',admin).send({name:'No amount cup',sport:'badminton',format:'round_robin',status:'draft',venue:'',starts_on:null,academy_id:s.a,prizes:[{position:'winner',kind:'cup_cash'}],categories:[]});
 assert.equal(noAmount.status,422,JSON.stringify(noAmount.body));
}finally{await s.db.close();}});
