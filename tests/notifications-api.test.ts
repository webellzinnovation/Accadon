import {test} from 'node:test';
import {MIGRATIONS} from './migrations.js';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import request from 'supertest';
import type pg from 'pg';
import {createApp} from '../server/app.js';
import {hashPassword} from '../server/live.js';

const origin='http://127.0.0.1:5173';const pw='Browser-test-only-password';
async function setup(){const db=new PGlite();for(const f of MIGRATIONS)await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));
 const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;
 const a=randomUUID();await query("INSERT INTO academies(id,name) VALUES($1,'Notify academy')",[a]);const hash=await hashPassword(pw);
 const admin=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'admin@example.test','Admin',$2,'academy_admin',$3)",[admin,hash,a]);
 const player=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'player@example.test','Player One',$2,'player')",[player,hash]);
 const profile=randomUUID();await query("INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,'Player One')",[profile,player]);
 const t=randomUUID();await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status) VALUES($1,$2,$3,'Notify cup','badminton','round_robin','published')",[t,a,admin]);
 const app=createApp(undefined,pool);
 async function login(email:string,portal='workspace'){const r=await request(app).post('/api/live/login').set('Origin',origin).send({email,password:pw,portal});assert.equal(r.status,200,JSON.stringify(r.body));return r.headers['set-cookie'][0].split(';')[0]}
 return{db,query,app,a,admin,player,profile,t,login}}

test('entry decisions notify the player in-app and queue an honest no-config email record',async()=>{
 const{query,app,player,t,login}=await setup();
 const pc=await login('player@example.test');
 const entry=randomUUID();await query("INSERT INTO tournament_entries(id,tournament_id,player_id,status) VALUES($1,$2,$3,'submitted')",[entry,t,player]);
 const ac=await login('admin@example.test','partner');
 const r=await request(app).patch(`/api/live/entries/${entry}`).set('Cookie',ac).set('Origin',origin).send({status:'accepted'});
 assert.equal(r.status,200,JSON.stringify(r.body));
 const notes=(await query('SELECT * FROM notifications WHERE account_id=$1',[player])).rows;
 assert.equal(notes.length,1);assert.equal(notes[0].kind,'entry_accepted');assert(notes[0].body.includes('Notify cup'));
 const outbox=(await query('SELECT * FROM notification_email_outbox WHERE account_id=$1',[player])).rows;
 assert.equal(outbox.length,1);assert.equal(outbox[0].status,'skipped_no_config');
 const list=await request(app).get('/api/live/notifications').set('Cookie',pc);
 assert.equal(list.body.notifications.length,1);
 const unread=await request(app).get('/api/live/notifications/unread-count').set('Cookie',pc);
 assert.equal(unread.body.unread,1);
 const read=await request(app).post(`/api/live/notifications/${list.body.notifications[0].id}/read`).set('Cookie',pc).set('Origin',origin).send({});
 assert.equal(read.status,200);
 const unread2=await request(app).get('/api/live/notifications/unread-count').set('Cookie',pc);
 assert.equal(unread2.body.unread,0);
});

test('email preference off skips the outbox entirely; notifications stay isolated per account',async()=>{
 const{query,app,player,t,login}=await setup();
 const pc=await login('player@example.test');
 const pref=await request(app).put('/api/live/notification-prefs').set('Cookie',pc).set('Origin',origin).send({email_enabled:false});
 assert.equal(pref.status,200,JSON.stringify(pref.body));
 const entry=randomUUID();await query("INSERT INTO tournament_entries(id,tournament_id,player_id,status) VALUES($1,$2,$3,'submitted')",[entry,t,player]);
 const ac=await login('admin@example.test','partner');
 const rej=await request(app).patch(`/api/live/entries/${entry}`).set('Cookie',ac).set('Origin',origin).send({status:'rejected'});
 assert.equal(rej.status,200,JSON.stringify(rej.body));
 assert.equal((await query('SELECT * FROM notifications WHERE account_id=$1',[player])).rows.length,1);
 assert.equal((await query('SELECT * FROM notification_email_outbox WHERE account_id=$1',[player])).rows.length,0);
 // another user sees nothing and cannot touch the player's notification
 const other=randomUUID();const hash=await hashPassword(pw);await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'other@example.test','Other',$2,'player')",[other,hash]);
 const oc=await login('other@example.test');
 const list=await request(app).get('/api/live/notifications').set('Cookie',oc);
 assert.equal(list.body.notifications.length,0);
 const nid=(await query('SELECT id FROM notifications WHERE account_id=$1',[player])).rows[0].id;
 const foreign=await request(app).post(`/api/live/notifications/${nid}/read`).set('Cookie',oc).set('Origin',origin).send({});
 assert.equal(foreign.status,404);
});

test('assessments and batch adds notify the player account',async()=>{
 const{query,app,a,admin,player,profile,login}=await setup();
 const hash=await hashPassword(pw);
 const coach=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'coach@example.test','Kavya',$2,'coach',$3)",[coach,hash,a]);
 const membership=randomUUID();await query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,'badminton','active',$4,now())",[membership,a,profile,admin]);
 const batch=randomUUID();await query("INSERT INTO batches(id,academy_id,name,sport,coach_id) VALUES($1,$2,'U-13','badminton',$3)",[batch,a,coach]);
 const cc=await login('coach@example.test','workspace');
 const ac=await login('admin@example.test','partner');
 const add=await request(app).post(`/api/live/batches/${batch}/members`).set('Cookie',ac).set('Origin',origin).send({membership_id:membership});
 assert.equal(add.status,201,JSON.stringify(add.body));
 const kinds=async()=>(await query('SELECT kind FROM notifications WHERE account_id=$1 ORDER BY created_at',[player])).rows.map(r=>r.kind);
 assert.deepEqual(await kinds(),['batch_added']);
 const assess=await request(app).post('/api/live/assessments').set('Cookie',cc).set('Origin',origin).send({profile_id:profile,batch_id:batch,assessed_on:'2026-10-18',rating:4,strengths:'Quick feet',focus:'Backhand'});
 assert.equal(assess.status,201,JSON.stringify(assess.body));
 assert.deepEqual(await kinds(),['batch_added','assessment_recorded']);
});

test('mark-all-read works and the session cookie persists 30 days',async()=>{
 const{query,app,player,login}=await setup();
 const pc=await login('player@example.test');
 for(let i=0;i<3;i++)await query("INSERT INTO notifications(id,account_id,kind,title,body) VALUES($1,$2,'test','T','B')",[randomUUID(),player]);
 const all=await request(app).post('/api/live/notifications/read-all').set('Cookie',pc).set('Origin',origin).send({});
 assert.equal(all.status,200,JSON.stringify(all.body));
 const unread=await request(app).get('/api/live/notifications/unread-count').set('Cookie',pc);
 assert.equal(unread.body.unread,0);
 const relogin=await request(app).post('/api/live/login').set('Origin',origin).send({email:'player@example.test',password:pw});
 assert.equal(relogin.status,200);
 const cookie=relogin.headers['set-cookie'][0];
 assert.match(cookie,/HttpOnly/);assert.match(cookie,/SameSite=Lax/);assert.match(cookie,/Path=\//);assert.match(cookie,/Max-Age=2592000/);
 const me=await request(app).get('/api/live/me').set('Cookie',cookie.split(';')[0]);
 assert.equal(me.status,200);assert.equal(me.body.user.email,'player@example.test');
});

test('allocated match reminder reaches player and parent once',async()=>{
 const{db,query,app,player,profile,t,login}=await setup();
 try{
  const hash=await hashPassword(pw);const parent=randomUUID();
  await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'parent@example.test','Parent One',$2,'parent')",[parent,hash]);
  await query("INSERT INTO guardian_profile_links(guardian_account_id,child_profile_id,relationship,status,verified_at) VALUES($1,$2,'parent','verified',now())",[parent,profile]);
  const opp=randomUUID();await query("INSERT INTO player_profiles(id,display_name) VALUES($1,'Opponent')",[opp]);
  const draw=randomUUID();await query("INSERT INTO tournament_draws(id,tournament_id,format,status,created_by) VALUES($1,$2,'round_robin','active',$3)",[draw,t,player]);
  const match=randomUUID();
  await query("INSERT INTO tournament_matches(id,draw_id,round,position,player_a,player_b,status,scheduled_at,court) VALUES($1,$2,1,1,$3,$4,'scheduled',now()+interval '1 day','Table 1')",[match,draw,profile,opp]);
  const pc=await login('player@example.test');
  const first=await request(app).get('/api/live/notifications').set('Cookie',pc);
  assert.equal(first.status,200,JSON.stringify(first.body));
  assert(first.body.notifications.some((n:{kind:string})=>n.kind==='match_reminder'));
  await request(app).get('/api/live/notifications').set('Cookie',pc);
  const rows=(await query("SELECT * FROM notifications WHERE account_id=$1 AND kind='match_reminder'",[player])).rows;
  assert.equal(rows.length,1);
  const parentCookie=await login('parent@example.test');
  const parentNotes=await request(app).get('/api/live/notifications').set('Cookie',parentCookie);
  assert(parentNotes.body.notifications.some((n:{kind:string})=>n.kind==='match_reminder'));
 }finally{await db.close()}
});

test('notification matrix: allocation and match over reach player parent coach organiser umpire',async()=>{
 const{db,query,app,a,admin,player,profile,t,login}=await setup();
 try{
  const hash=await hashPassword(pw);
  const mk=async(email:string,role:string,academy:string|null)=>{const id=randomUUID();
   await query('INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,$2,$3,$4,$5,$6)',[id,email,email,hash,role,academy]);return id};
  const parent=await mk('matrix-parent@example.test','parent',null);
  await query("INSERT INTO guardian_profile_links(guardian_account_id,child_profile_id,relationship,status,verified_at) VALUES($1,$2,'parent','verified',now())",[parent,profile]);
  const coach=await mk('matrix-coach@example.test','coach',a);
  const membership=randomUUID();
  await query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,'table_tennis','active',$4,now())",[membership,a,profile,admin]);
  const batch=randomUUID();
  await query("INSERT INTO batches(id,academy_id,name,sport,coach_id) VALUES($1,$2,'Matrix batch','table_tennis',$3)",[batch,a,coach]);
  await query('INSERT INTO batch_members(id,batch_id,membership_id,added_by) VALUES($1,$2,$3,$4)',[randomUUID(),batch,membership,admin]);
  const umpire=await mk('matrix-umpire@example.test','player',null);
  await query("INSERT INTO tournament_staff(tournament_id,user_id,role) VALUES($1,$2,'umpire')",[t,umpire]);
  const opp=randomUUID();await query("INSERT INTO player_profiles(id,display_name) VALUES($1,'Opponent')",[opp]);
  const draw=randomUUID();await query("INSERT INTO tournament_draws(id,tournament_id,format,status,created_by) VALUES($1,$2,'round_robin','active',$3)",[draw,t,admin]);
  const match=randomUUID();
  await query("INSERT INTO tournament_matches(id,draw_id,round,position,player_a,player_b,status) VALUES($1,$2,1,1,$3,$4,'scheduled')",[match,draw,profile,opp]);
  const ac=await login('admin@example.test','partner');
  const sched=await request(app).patch(`/api/live/matches/${match}/schedule`).set('Cookie',ac).set('Origin',origin)
   .send({scheduled_at:new Date(Date.now()+86400000).toISOString(),court:'Table 3'});
  assert.equal(sched.status,200,JSON.stringify(sched.body));
  const kinds=async(id:string)=>(await query('SELECT kind,body FROM notifications WHERE account_id=$1',[id])).rows as {kind:string;body:string}[];
  assert((await kinds(player)).some(n=>n.kind==='match_scheduled'&&n.body.includes('Table 3')));
  assert((await kinds(parent)).some(n=>n.kind==='match_scheduled'));
  assert((await kinds(coach)).some(n=>n.kind==='match_allocated_coach'&&n.body.includes('Table 3')));
  assert((await kinds(umpire)).some(n=>n.kind==='fixture_ready'));
  const scored=await request(app).post(`/api/live/matches/${match}/score`).set('Cookie',ac).set('Origin',origin)
   .send({result_type:'played',score_a:3,score_b:1});
  assert.equal(scored.status,200,JSON.stringify(scored.body));
  assert((await kinds(player)).some(n=>n.kind==='match_result'));
  assert((await kinds(parent)).some(n=>n.kind==='match_result'));
  assert((await kinds(coach)).some(n=>n.kind==='match_result_coach'));
  assert((await kinds(admin)).some(n=>n.kind==='match_over_organiser'));
  assert((await kinds(umpire)).some(n=>n.kind==='match_over_umpire'));
 }finally{await db.close()}
});
