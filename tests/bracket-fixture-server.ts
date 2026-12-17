// TEST-ONLY: isolated embedded Postgres for bracket-balance browser verification. Never imported by production.
import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const db=new PGlite();for(const f of ['001_inquiries','002_academy_inquiries','003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching', '011_notifications', '012_payments', '013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));
const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;
const acad=randomUUID(),adm=randomUUID();
await query("INSERT INTO academies(id,name,city) VALUES($1,'Bracket Test Academy','Pune')",[acad]);
await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'bracket-admin@example.test','Bracket Admin',$2,'academy_admin',$3)",[adm,await hashPassword('Browser-test-only-password'),acad]);
await query("INSERT INTO app_users(id,email,display_name,password_hash,role,role_pending) VALUES($1,'pending-parent@example.test','Pending Parent',$2,'player',true)",[randomUUID(),await hashPassword('Browser-test-only-password')]);
await query("INSERT INTO academy_subscriptions(id,academy_id,plan_id,status) VALUES($1,$2,'professional','active')",[randomUUID(),acad]);
const players:string[]=[];
for(let i=0;i<32;i++){const p=randomUUID();players.push(p);await query(`INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')`,[p,`bracket-p${i+1}@example.test`,`Player ${i+1}`,await hashPassword('Browser-test-only-password')])}
for(const [name,count] of [['Bracket 8',8],['Bracket 16',16],['Bracket 32',32],['Bracket 10 byes',10],['Bracket 5 byes',5]] as [string,number][]){
 const t=randomUUID();
 await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on) VALUES($1,$2,$3,$4,'badminton','single_elimination','published','Hall B','2026-12-12')",[t,acad,adm,name]);
 for(let i=0;i<count;i++)await query("INSERT INTO tournament_entries(id,tournament_id,player_id,status) VALUES($1,$2,$3,'accepted')",[randomUUID(),t,players[i]]);
}
{const t=randomUUID();
 await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on) VALUES($1,$2,$3,'Groups Cup 8','table_tennis','groups_elimination','published','Hall A','2026-12-14')",[t,acad,adm]);
 for(let i=0;i<8;i++)await query("INSERT INTO tournament_entries(id,tournament_id,player_id,status) VALUES($1,$2,$3,'accepted')",[randomUUID(),t,players[i]]);}
const server=createApp(undefined,pool).listen(3001,'127.0.0.1',()=>console.log('TEST FIXTURE READY'));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{server.close(()=>{void db.close().then(()=>process.exit(0))})});
