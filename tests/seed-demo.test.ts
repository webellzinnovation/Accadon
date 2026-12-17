import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {seedDemo} from '../server/seed-demo.js';
import {verifyPassword} from '../server/live.js';

const MIGRATIONS=['001_inquiries','002_academy_inquiries','003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching','011_notifications','012_payments','013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids','047_seasons'];
const PW='Demo-seed-password-1';
const KEYS=['ADMIN_CREASELINE','COACH_CREASELINE','ASSISTANT_CREASELINE','FAMILY_CREASELINE','ORGANIZER_CREASELINE','ADMIN_SMASHCRAFTERS','COACH_SMASHCRAFTERS','ASSISTANT_SMASHCRAFTERS','FAMILY_SMASHCRAFTERS','ORGANIZER_SMASHCRAFTERS','PARENT','PLAYER'];
const EMAILS:Record<string,string>={ADMIN_CREASELINE:'admin@creaseline.test',COACH_CREASELINE:'coach@creaseline.test',ASSISTANT_CREASELINE:'assistant@creaseline.test',FAMILY_CREASELINE:'family@creaseline.test',ORGANIZER_CREASELINE:'tournaments@creaseline.test',ADMIN_SMASHCRAFTERS:'admin@smashcrafters.test',COACH_SMASHCRAFTERS:'coach@smashcrafters.test',ASSISTANT_SMASHCRAFTERS:'assistant@smashcrafters.test',FAMILY_SMASHCRAFTERS:'family@smashcrafters.test',ORGANIZER_SMASHCRAFTERS:'tournaments@smashcrafters.test',PARENT:'parent@accadon.test',PLAYER:'player@accadon.test'};

async function boot(){
 const db=new PGlite();
 for(const f of MIGRATIONS)await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));
 const query=async(sql:string,params?:unknown[])=>{const r=await db.query(sql,params);return{rows:r.rows,rowCount:r.rows.length}};
 return{db,query};
}
const passwords=Object.fromEntries(KEYS.map(k=>[k,PW]));

test('demo seed creates one login per role with valid credentials and correct scoping',async()=>{
 const{query}=await boot();
 await seedDemo({query},passwords);
 for(const key of KEYS){
  const r=await query('SELECT role,academy_id,password_hash FROM app_users WHERE email=$1',[EMAILS[key]]);
  assert.equal(r.rows.length,1,`missing account ${EMAILS[key]}`);
  assert.ok(await verifyPassword(PW,r.rows[0].password_hash as string),`password does not verify for ${EMAILS[key]}`);
 }
 const scoped=await query("SELECT email FROM app_users WHERE email LIKE '%.test' AND ((role IN ('academy_admin','family','coach','assistant_coach') AND academy_id IS NULL) OR (role IN ('organizer','parent','player') AND academy_id IS NOT NULL))");
 assert.equal(scoped.rows.length,0,'role/academy scoping violated');
 const subs=await query("SELECT COUNT(*)::int AS n FROM academy_subscriptions s JOIN academies a ON a.id=s.academy_id WHERE a.name IN ('CreaseLine','SmashCrafters')");
 assert.equal(subs.rows[0].n,2);
 const orgs=await query("SELECT COUNT(*)::int AS n FROM organizer_subscriptions");
 assert.equal(orgs.rows[0].n,2);
});

test('demo seed is idempotent: re-run resets the password without duplicating rows',async()=>{
 const{query}=await boot();
 await seedDemo({query},passwords);
 await seedDemo({query},{...passwords,PARENT:'Demo-seed-password-2'});
 const users=await query("SELECT COUNT(*)::int AS n FROM app_users WHERE email LIKE '%.test'");
 assert.equal(users.rows[0].n,KEYS.length);
 const academies=await query("SELECT COUNT(*)::int AS n FROM academies WHERE name IN ('CreaseLine','SmashCrafters')");
 assert.equal(academies.rows[0].n,2);
 const parent=await query('SELECT password_hash FROM app_users WHERE email=$1',[EMAILS.PARENT]);
 assert.ok(await verifyPassword('Demo-seed-password-2',parent.rows[0].password_hash as string));
 const entries=await query('SELECT COUNT(*)::int AS n FROM tournaments');
 assert.equal(entries.rows[0].n,4);
 const links=await query('SELECT COUNT(*)::int AS n FROM guardian_profile_links');
 assert.equal(links.rows[0].n,4);
 const batches=await query('SELECT COUNT(*)::int AS n FROM batches');
 assert.equal(batches.rows[0].n,2);
});

test('demo seed rejects short passwords before touching the database',async()=>{
 const{query}=await boot();
 await assert.rejects(()=>seedDemo({query},{...passwords,PLAYER:'short'}),/PLAYER/);
 const users=await query('SELECT COUNT(*)::int AS n FROM app_users');
 assert.equal(users.rows[0].n,0);
});
