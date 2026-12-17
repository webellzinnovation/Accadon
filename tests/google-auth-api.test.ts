// Google sign-in: ID-token verification (signature, issuer, audience, expiry,
// verified email), account linking by email/sub, new-player provisioning and
// per-portal role gating. Uses a local JWKS server with a test key pair.
import {test,before,after} from 'node:test';import assert from 'node:assert/strict';import request from 'supertest';import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID,generateKeyPairSync,createSign,createPrivateKey,type KeyObject} from 'node:crypto';import {createServer,type Server} from 'node:http';import type pg from 'pg';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const origin='http://127.0.0.1:5173';const pw='Synthetic-test-only-password';
let jwksServer:Server;let jwksUrl='';let priv:KeyObject;
before(async()=>{
 const pair=generateKeyPairSync('rsa',{modulusLength:2048});
 priv=pair.privateKey;
 const jwk=pair.publicKey.export({format:'jwk'});
 jwksServer=createServer((_req,res)=>{res.setHeader('content-type','application/json');res.end(JSON.stringify({keys:[{...jwk,kid:'test-key',use:'sig',alg:'RS256'}]}))});
 await new Promise<void>(r=>jwksServer.listen(0,'127.0.0.1',r));
 const addr=jwksServer.address();jwksUrl=`http://127.0.0.1:${typeof addr==='object'&&addr?addr.port:0}/certs`;
 process.env.GOOGLE_JWKS_URL=jwksUrl;process.env.GOOGLE_CLIENT_ID='test-client';
});
after(async()=>{await new Promise(r=>jwksServer.close(r));delete process.env.GOOGLE_JWKS_URL;delete process.env.GOOGLE_CLIENT_ID});
const b64=(o:object)=>Buffer.from(JSON.stringify(o)).toString('base64url');
function jwt(payload:Record<string,unknown>,key:KeyObject=priv){const h=b64({alg:'RS256',kid:'test-key',typ:'JWT'});const p=b64(payload);const sig=createSign('RSA-SHA256').update(`${h}.${p}`).sign(key).toString('base64url');return `${h}.${p}.${sig}`}
const token=(over:Record<string,unknown>={})=>jwt({iss:'https://accounts.google.com',aud:'test-client',sub:'g-100',email:'newuser@example.test',email_verified:true,name:'New User',exp:Math.floor(Date.now()/1000)+600,...over});

async function setup(){
 const db=new PGlite();
 for(const f of ['003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching','011_notifications','012_payments','013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));
 const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};
 const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;
 const hash=await hashPassword(pw);
 await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'member@example.test','Member Player',$2,'player')",[randomUUID(),hash]);
 await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'org@example.test','Organizer One',$2,'organizer')",[randomUUID(),hash]);
 const app=createApp(undefined,pool);
 return{db,query,app};
}

test('config endpoint reports the configured client id',async()=>{const s=await setup();try{
 const r=await request(s.app).get('/api/live/auth/config');
 assert.equal(r.status,200);assert.equal(r.body.google_client_id,'test-client');
}finally{await s.db.close()}});

test('existing password account is linked by email and signed in via Google',async()=>{const s=await setup();try{
 const r=await request(s.app).post('/api/live/auth/google').set('Origin',origin).send({credential:token({sub:'g-900',email:'member@example.test',name:'Member Player'}),portal:'workspace'});
 assert.equal(r.status,200,JSON.stringify(r.body));
 const cookie=r.headers['set-cookie'][0].split(';')[0];
 const me=await request(s.app).get('/api/live/me').set('Cookie',cookie);
 assert.equal(me.status,200);assert.equal(me.body.user.email,'member@example.test');assert.equal(me.body.user.role,'player');
 const linked=(await s.query("SELECT google_sub FROM app_users WHERE email='member@example.test'")).rows[0];
 assert.equal(linked.google_sub,'g-900');
}finally{await s.db.close()}});

test('new Google email on the workspace portal is provisioned as a player',async()=>{const s=await setup();try{
 const r=await request(s.app).post('/api/live/auth/google').set('Origin',origin).send({credential:token({}),portal:'workspace'});
 assert.equal(r.status,200,JSON.stringify(r.body));
 const cookie=r.headers['set-cookie'][0].split(';')[0];
 const me=await request(s.app).get('/api/live/me').set('Cookie',cookie);
 assert.equal(me.status,200);assert.equal(me.body.user.role,'player');assert.equal(me.body.user.display_name,'New User');
 // second sign-in follows the google_sub path, no duplicate account
 const again=await request(s.app).post('/api/live/auth/google').set('Origin',origin).send({credential:token({}),portal:'workspace'});
 assert.equal(again.status,200);
 const n=(await s.query("SELECT count(*)::int AS n FROM app_users WHERE email='newuser@example.test'")).rows[0].n;
 assert.equal(n,1);
}finally{await s.db.close()}});

test('new Google email is refused on the partner portal; existing organizer signs in',async()=>{const s=await setup();try{
 const fresh=await request(s.app).post('/api/live/auth/google').set('Origin',origin).send({credential:token({sub:'g-777',email:'fresh@example.test'}),portal:'partner'});
 assert.equal(fresh.status,401);
 const org=await request(s.app).post('/api/live/auth/google').set('Origin',origin).send({credential:token({sub:'g-800',email:'org@example.test',name:'Organizer One'}),portal:'partner'});
 assert.equal(org.status,200,JSON.stringify(org.body));
 // and a player role is refused on the partner portal
 const member=await request(s.app).post('/api/live/auth/google').set('Origin',origin).send({credential:token({sub:'g-900',email:'member@example.test'}),portal:'partner'});
 assert.equal(member.status,401);
}finally{await s.db.close()}});

test('forged, wrong-audience, expired and unverified tokens are refused',async()=>{const s=await setup();try{
 const other=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey;
 const forged=await request(s.app).post('/api/live/auth/google').set('Origin',origin).send({credential:jwt({iss:'https://accounts.google.com',aud:'test-client',sub:'g-100',email:'forged@example.test',email_verified:true,name:'Forged',exp:Math.floor(Date.now()/1000)+600},other),portal:'workspace'});
 assert.equal(forged.status,401,'forged: '+JSON.stringify(forged.body));
 const wrongAud=await request(s.app).post('/api/live/auth/google').set('Origin',origin).send({credential:token({aud:'someone-else'}),portal:'workspace'});
 assert.equal(wrongAud.status,401,'wrongAud: '+JSON.stringify(wrongAud.body));
 const expired=await request(s.app).post('/api/live/auth/google').set('Origin',origin).send({credential:token({exp:Math.floor(Date.now()/1000)-3600}),portal:'workspace'});
 assert.equal(expired.status,401,'expired: '+JSON.stringify(expired.body));
 const unverified=await request(s.app).post('/api/live/auth/google').set('Origin',origin).send({credential:token({email_verified:false}),portal:'workspace'});
 assert.equal(unverified.status,401,'unverified: '+JSON.stringify(unverified.body));
 const badIssuer=await request(s.app).post('/api/live/auth/google').set('Origin',origin).send({credential:token({iss:'https://evil.example'}),portal:'workspace'});
 assert.equal(badIssuer.status,401,'badIssuer: '+JSON.stringify(badIssuer.body));
}finally{await s.db.close()}});
