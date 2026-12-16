// TEST-ONLY: isolated embedded Postgres for browser verification. Never imported by production.
import {PGlite} from '@electric-sql/pglite';import {readFileSync} from 'node:fs';import {randomUUID} from 'node:crypto';import type pg from 'pg';import {createApp} from '../server/app.js';import {hashPassword} from '../server/live.js';
const db=new PGlite();for(const f of ['001_inquiries','002_academy_inquiries','003_live_foundation','004_parent_workspace','005_partner_portals','006_superadmin_console','007_websites','008_independent_organizers','009_draws','010_coaching', '011_notifications', '012_payments', '013_tournament_scope','014_assistant_coach','015_attendance','016_packages','017_assessments_v2','018_matchday','019_scheduling','020_groups','021_creation','022_google_auth','023_onboarding','024_category_format','025_prizes','027_category_draws','028_entry_details','029_academy_approval','030_plan_tiers','031_free_tournaments','032_plan_cleanup','033_venues','034_tournament_staff','035_entry_rules','036_entry_per_category','037_branding_sponsors','038_media_streams_finances','039_academy_tournament_access','040_player_identity','041_player_pause','042_player_gender','043_entry_source','044_match_entrant_profile','045_entrant_profile_entry_key','046_member_ids'])await db.exec(readFileSync(`db/migrations/${f}.sql`,'utf8'));
const query=async(sql:string,p?:unknown[])=>{const r=await db.query(sql,p);return{rows:r.rows,rowCount:r.rows.length||r.affectedRows||0}};const pool={query,connect:async()=>({query,release(){}})} as unknown as pg.Pool;
const id=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'superadmin')",[id,'synthetic-admin@example.test','Synthetic test admin',await hashPassword('Browser-test-only-password')]);
if(process.env.FIXTURE_WEBSITE==='1'){
const acad=randomUUID(),adm=randomUUID(),prof=randomUUID(),mem1=randomUUID(),mem2=randomUUID(),tourn=randomUUID();
await query("INSERT INTO academies(id,name,city) VALUES($1,'Demo City Racquets','Bengaluru')",[acad]);
await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,$2,$3,$4,'academy_admin',$5)",[adm,'admin@racquets.test','Demo Admin',await hashPassword('Browser-test-only-password'),acad]);
await query("INSERT INTO academy_subscriptions(id,academy_id,plan_id,status) VALUES($1,$2,'professional','active')",[randomUUID(),acad]);
await query("INSERT INTO player_profiles(id,display_name) VALUES($1,'Demo Player')",[prof]);
await query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,'table_tennis','active',$4,now()),($5,$2,$3,'badminton','active',$4,now())",[mem1,acad,prof,adm,mem2]);
await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on) VALUES($1,$2,$3,'City Open 2026','table_tennis','single_elimination','published','Demo Hall','2026-11-20')",[tourn,acad,adm]);
await query("INSERT INTO academy_websites(academy_id,template_id,slug,published,sections) VALUES($1,'vibrant-pulse','demo-racquets',true,$2)",[acad,JSON.stringify({hero:{title:'Demo City Racquets',subtitle:'Table tennis and badminton coaching in Bengaluru'},contact:{email:'hello@racquets.test',phone:'+91 90000 00000'}})]);
}
if(process.env.FIXTURE_DRAWS==='1'){
const dAcad=randomUUID(),dAdm=randomUUID(),rrT=randomUUID(),seT=randomUUID();
await query("INSERT INTO academies(id,name,city) VALUES($1,'Smash Point Academy','Pune')",[dAcad]);
await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'draws-admin@example.test','Draws Admin',$2,'academy_admin',$3)",[dAdm,await hashPassword('Browser-test-only-password'),dAcad]);
{const pa=randomUUID(),pu=randomUUID();await query("INSERT INTO academies(id,name,city,approval_status) VALUES($1,'Pending Academy','Chennai','pending')",[pa]);await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'pending-admin@example.test','Pending Admin',$2,'academy_admin',$3)",[pu,await hashPassword('Browser-test-only-password'),pa])}
await query("INSERT INTO academy_subscriptions(id,academy_id,plan_id,status) VALUES($1,$2,'professional','active')",[randomUUID(),dAcad]);
{const fa=randomUUID(),fu=randomUUID();await query("INSERT INTO academies(id,name,city) VALUES($1,'Free Plan Academy','Madurai')",[fa]);await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'free-admin@example.test','Free Admin',$2,'academy_admin',$3)",[fu,await hashPassword('Browser-test-only-password'),fa]);await query("INSERT INTO academy_subscriptions(id,academy_id,plan_id,status) VALUES($1,$2,'free','trial')",[randomUUID(),fa])}
for(const n of ['Aarav Kumar','Meera Iyer','Rohan Das']){const pr=randomUUID();await query("INSERT INTO player_profiles(id,display_name) VALUES($1,$2)",[pr,n]);await query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,'table_tennis','requested',$4,now())",[randomUUID(),dAcad,pr,dAdm])}
await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on) VALUES($1,$2,$3,'Winter Round Robin','table_tennis','round_robin','published','Hall A','2026-12-05'),($4,$2,$3,'Winter Knockout','table_tennis','single_elimination','published','Hall B','2026-12-12')",[rrT,dAcad,dAdm,seT]);
for(let i=0;i<5;i++){const p=randomUUID();await query(`INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')`,[p,`draws-p${i+1}@example.test`,`${['Aarav Kulkarni','Meera Iyer','Rohan Pillai','Sanya Kapoor','Vikram Shetty'][i]}`,await hashPassword('Browser-test-only-password')]);const prof=randomUUID();await query("INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,$3)",[prof,p,`${['Aarav Kulkarni','Meera Iyer','Rohan Pillai','Sanya Kapoor','Vikram Shetty'][i]}`]);if(i<4)await query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,status) VALUES($1,$2,$3,$4,'accepted')",[randomUUID(),rrT,p,prof]);await query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,status) VALUES($1,$2,$3,$4,'accepted')",[randomUUID(),seT,p,prof]);}
{const ccT=randomUUID(),cA=randomUUID(),cB=randomUUID();
await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on) VALUES($1,$2,$3,'Two Category Cup','table_tennis','single_elimination','published','Hall C','2026-12-20')",[ccT,dAcad,dAdm]);
await query("INSERT INTO tournament_categories(id,tournament_id,event_type,kind,label,format) VALUES($1,$2,'singles','open','Open A','round_robin'),($3,$2,'singles','open','Open B','single_elimination')",[cA,ccT,cB]);
for(let i=0;i<7;i++){const p=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')",[p,`cat-p${i+1}@example.test`,`${['Dev Malhotra','Nisha Bhat','Kabir Sen','Tara Menon','Om Prakash','Leela Nair','Arnav Joshi'][i]}`,await hashPassword('Browser-test-only-password')]);await query("INSERT INTO tournament_entries(id,tournament_id,player_id,category_id,status) VALUES($1,$2,$3,$4,'accepted')",[randomUUID(),ccT,p,i<3?cA:cB])}}
// Roles the picker must cover: parents, an independent organiser, a co-organiser and a table umpire.
{const h=await hashPassword('Browser-test-only-password');
const rrV=randomUUID();await query("INSERT INTO tournament_venues(id,tournament_id,name,address) VALUES($1,$2,'Hall A','Balewadi Sports Complex, Pune')",[rrV,rrT]);
const t1=randomUUID(),t2=randomUUID();await query("INSERT INTO venue_courts(id,venue_id,name,kind,position) VALUES($1,$2,'Table 1','table',1),($3,$2,'Table 2','table',2)",[t1,rrV,t2]);
const child=async(n:string)=>{const pr=randomUUID();await query("INSERT INTO player_profiles(id,display_name) VALUES($1,$2)",[pr,n]);return pr};
await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'family-demo@example.test','Meera Family',$2,'family',$3)",[randomUUID(),h,dAcad]);
const p1=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'parent-one@example.test','Nikhil Menon',$2,'parent')",[p1,h]);
await query("INSERT INTO parent_profiles(account_id,name,location) VALUES($1,'Nikhil Menon','Pune')",[p1]);
const c1=await child('Ishaan Menon');
await query("INSERT INTO guardian_profile_links(guardian_account_id,child_profile_id,relationship,status,verified_at) VALUES($1,$2,'parent','verified',now())",[p1,c1]);
await query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,status) VALUES($1,$2,$3,$4,'accepted')",[randomUUID(),rrT,p1,c1]);
// a second child under the same guardian, entered in the same event
const c1b=await child('Aarohi Menon');
await query("INSERT INTO guardian_profile_links(guardian_account_id,child_profile_id,relationship,status,verified_at) VALUES($1,$2,'parent','verified',now())",[p1,c1b]);
await query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,status) VALUES($1,$2,$3,$4,'accepted')",[randomUUID(),rrT,p1,c1b]);
await query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,status) VALUES($1,$2,$3,$4,'accepted')",[randomUUID(),seT,p1,c1]);
const p2=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'parent-two@example.test','Anita Rao',$2,'parent')",[p2,h]);
await query("INSERT INTO parent_profiles(account_id,name,location) VALUES($1,'Anita Rao','Pune')",[p2]);
const c2=await child('Kavya Rao'),c3=await child('Arjun Rao');
await query("INSERT INTO guardian_profile_links(guardian_account_id,child_profile_id,relationship,status,verified_at) VALUES($1,$2,'parent','verified',now()),($1,$3,'parent','verified',now())",[p2,c2,c3]);
await query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,status) VALUES($1,$2,$3,$4,'accepted')",[randomUUID(),rrT,p2,c2]);
await query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,status) VALUES($1,$2,$3,$4,'accepted')",[randomUUID(),seT,p2,c3]);
const og=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'organiser@example.test','Pune Series Desk',$2,'organizer')",[og,h]);
const orgT=randomUUID();await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on,entry_scope) VALUES($1,NULL,$2,'Pune Open Series','table_tennis','single_elimination','published','Balewadi Hall','2026-12-18','open')",[orgT,og]);
for(let i=0;i<3;i++){const u=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')",[u,`series-p${i+1}@example.test`,`${['Aditya Rane','Priya Deshmukh','Sameer Kulkarni'][i]}`,h]);await query("INSERT INTO tournament_entries(id,tournament_id,player_id,status) VALUES($1,$2,$3,'accepted')",[randomUUID(),orgT,u])}
const co=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'co-organiser@example.test','Sana Co-Organiser',$2,'organizer')",[co,h]);
await query("INSERT INTO tournament_staff(tournament_id,user_id,role) VALUES($1,$2,'co_organiser')",[rrT,co]);
const um=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'umpire@example.test','Vikram Umpire',$2,'parent')",[um,h]);
await query("INSERT INTO parent_profiles(account_id,name,location) VALUES($1,'Vikram Umpire','Pune')",[um]);
await query("INSERT INTO tournament_staff(tournament_id,user_id,role,court_id) VALUES($1,$2,'umpire',$3)",[rrT,um,t1]);
// The umpire's desk needs work to show: a live draw on the round robin with two
// matches scheduled on the court this umpire is assigned to. Matches only reach
// a court official once a court name is set on them, which scheduling does.
const rrDraw=randomUUID();
await query("INSERT INTO tournament_draws(id,tournament_id,format,status,created_by) VALUES($1,$2,'round_robin','active',$3)",[rrDraw,rrT,dAdm]);
{const rows=(await query("SELECT COALESCE(e.profile_id,e.player_id) AS pid FROM tournament_entries e WHERE e.tournament_id=$1 AND e.status='accepted' ORDER BY e.created_at LIMIT 4",[rrT])).rows as {pid:string}[];
 for(let i=0;i+1<rows.length;i+=2)await query("INSERT INTO tournament_matches(id,draw_id,round,position,player_a,player_b,status,court,scheduled_at) VALUES($1,$2,1,$3,$4,$5,'scheduled','Table 1',now()+interval '20 minutes')",[randomUUID(),rrDraw,i/2+1,rows[i].pid,rows[i+1].pid]);}
// A second organiser who runs a club's events. The schema will not let one
// account be an organiser and belong to an academy (app_users_scope_check, from
// migration 008), so the club lives on the tournament: this organiser owns a
// club-scoped event inside a named academy, alongside their open series.
const rcAcad=randomUUID();
await query("INSERT INTO academies(id,name,city,published,approval_status) VALUES($1,'Riverside Racquets','Pune',true,'approved')",[rcAcad]);
const rcOrg=randomUUID();
await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'club-organiser@example.test','Riverside Desk',$2,'organizer',NULL)",[rcOrg,h]);
await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on,entry_scope) VALUES($1,$2,$3,'Riverside Club Cup','table_tennis','single_elimination','published','Riverside Hall','2026-12-20','club')",[randomUUID(),rcAcad,rcOrg]);
const co2=randomUUID();await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'coach@example.test','Kavya Coach',$2,'coach',$3)",[co2,h,dAcad]);
const bt=randomUUID();await query("INSERT INTO batches(id,academy_id,name,sport,coach_id,schedule_label,venue) VALUES($1,$2,'U-13 Table Tennis','table_tennis',$3,'Mon/Wed 5-6 PM','Hall A')",[bt,dAcad,co2]);
const bt2=randomUUID(),bt3=randomUUID();
await query("INSERT INTO batches(id,academy_id,name,sport,coach_id,schedule_label,venue) VALUES($1,$2,'U-11 Beginners','table_tennis',$3,'Tue/Thu 6-7 PM','Hall B'),($4,$2,'Elite Squad','table_tennis',$3,'Mon to Fri 6:30-7:30 AM','Hall A')",[bt2,dAcad,co2,bt3]);
await query("INSERT INTO batch_members(id,batch_id,membership_id,added_by) SELECT gen_random_uuid(),$1,id,$2 FROM academy_memberships WHERE academy_id=$3 AND sport='table_tennis' ORDER BY created_at LIMIT 8",[bt2,dAdm,dAcad]);
await query("INSERT INTO batch_members(id,batch_id,membership_id,added_by) SELECT gen_random_uuid(),$1,id,$2 FROM academy_memberships WHERE academy_id=$3 AND sport='table_tennis' AND id IN (SELECT id FROM academy_memberships WHERE academy_id=$3 AND sport='table_tennis' ORDER BY created_at LIMIT 12)",[bt3,dAdm,dAcad]);
await query("INSERT INTO batch_members(id,batch_id,membership_id,added_by) SELECT gen_random_uuid(),$1,id,$2 FROM academy_memberships WHERE academy_id=$3 AND sport='table_tennis'",[bt,dAdm,dAcad]);
const girls=['Meera','Kavya','Diya','Ananya','Sara','Ira','Tara','Nisha','Riya','Pooja','Maya','Sneha','Trisha','Zoya'];
const phoneFor=(i:number)=>{const prefix=['98450','99620','98860','90030','94440','97890'][i%6];return '+91 '+prefix+' '+String(10000+((i*7919+3571)%89999))};
 // A realistic academy: 30 players, three packages, four parents with two children
 // each, mixed paid and unpaid, renewals due, some never assessed, payments on record.
 {const first=['Aarav','Meera','Rohan','Ishaan','Kavya','Arjun','Diya','Vihaan','Ananya','Kabir','Sara','Neel','Ira','Dev','Tara','Yash','Nisha','Om','Riya','Arnav','Pooja','Kiran','Laksh','Maya','Nikhil','Sneha','Aditya','Trisha','Varun','Zoya'];
  const last=['Kumar','Iyer','Das','Menon','Rao','Sharma','Nair','Patel','Reddy','Bose'];
  const p1=randomUUID(),p2=randomUUID(),p3=randomUUID();
  await query("INSERT INTO academy_packages(id,academy_id,name,day_type,weekly_sessions,monthly_sessions,preferred_slot,price_paise,description) VALUES($1,$2,'Weekday Foundation','weekdays',3,12,'morning',350000,'Three weekday sessions a month')",[p1,dAcad]);
  await query("INSERT INTO academy_packages(id,academy_id,name,day_type,weekly_sessions,monthly_sessions,preferred_slot,price_paise,description) VALUES($1,$2,'Weekend Squad','weekend',2,8,'evening',280000,'Two weekend sessions a month')",[p2,dAcad]);
  await query("INSERT INTO academy_packages(id,academy_id,name,day_type,weekly_sessions,monthly_sessions,preferred_slot,price_paise,description) VALUES($1,$2,'Elite Monthly','all',5,20,'mixed',520000,'Five sessions a week with assessments')",[p3,dAcad]);
  const packs=[{id:p1,monthly:12},{id:p2,monthly:8},{id:p3,monthly:20}];
  const kids:string[]=[];
  for(let i=0;i<30;i++){
   const name=first[i%first.length]+' '+last[i%last.length];const u=randomUUID(),pr=randomUUID();kids.push(pr);
   await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')",[u,`academy-p${i+1}@example.test`,name,await hashPassword('Browser-test-only-password')]);
   const dob=`${2007+Math.floor(i/2)}-${String(1+(i%12)).padStart(2,'0')}-${String(1+(i%27)).padStart(2,'0')}`;
   await query("INSERT INTO player_profiles(id,account_id,display_name,phone,email,date_of_birth,player_code,gender) VALUES($1,$2,$3,$4,$5,$6,$7,$8)",[pr,u,name,phoneFor(i),`${first[i%first.length].toLowerCase()}.${last[i%last.length].toLowerCase()}${i+1}@example.test`,dob,'ESTT-'+String(101+i),girls.includes(first[i%first.length])?'female':'male']);
   const mem=randomUUID();
   await query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,$4,'active',$5,now()-($6||' days')::interval)",[mem,dAcad,pr,'table_tennis',dAdm,String(20+(i*7)%300)]);
   if(i%11===2)await query("UPDATE academy_memberships SET paused_at=now()-(($2||' days')::interval) WHERE id=$1",[mem,String(3+(i%5))]);
   const pk=packs[i%packs.length];
   const offset=i%7===0?-3:i%5===0?4:20+(i%10);
   if(i%13!==5)await query("INSERT INTO player_packages(id,academy_id,membership_id,package_id,start_date,renewal_date,fee_amount_paise,payment_status,created_by) VALUES($1,$2,$3,$4,CURRENT_DATE-24,CURRENT_DATE+$5::int,$6,$7,$8)",[randomUUID(),dAcad,mem,pk.id,offset,350000+(i%3)*100000,i%4===0?'pending':'paid',dAdm]);
   const used=i%13===5?0:Math.min(pk.monthly,(i*3)%(pk.monthly+1));
   await query("INSERT INTO attendance_records(id,academy_id,batch_id,session_date,slot,profile_id,status,marked_by) VALUES(gen_random_uuid(),$1,$2,CURRENT_DATE,'morning',$3,$4,$5) ON CONFLICT DO NOTHING",[dAcad,bt,pr,i%6===0?'absent':'present',dAdm]);
   for(let k=0;k<used;k++)await query("INSERT INTO attendance_records(id,academy_id,batch_id,session_date,slot,profile_id,status,marked_by) VALUES(gen_random_uuid(),$1,$2,CURRENT_DATE-$3::int,$4,$5,'present',$6)",[dAcad,bt,1+((k*2)%40),k%2?'evening':'morning',pr,dAdm]);
   if(i%5!==0){const n=1+(i%3);for(let k=0;k<n;k++)await query("INSERT INTO assessments(id,academy_id,profile_id,coach_id,assessed_on,rating,strengths,focus) VALUES(gen_random_uuid(),$1,$2,$3,CURRENT_DATE-$4::int,$5,$6,$7)",[dAcad,pr,dAdm,3+k*14,1+((i+k)%5),'Forehand loop and footwork','Serve variation under pressure'])}
  }
  for(let g=0;g<4;g++){
   const u=randomUUID();const email=`guardian${g+1}@example.test`;
   const gname=['Sudhir Menon','Latha Iyer','Prakash Rao','Anita Sharma'][g];
   await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'parent')",[u,email,gname,await hashPassword('Browser-test-only-password')]);
   await query("INSERT INTO parent_profiles(account_id,name,location) VALUES($1,$2,'Pune')",[u,gname]);
   for(const child of [kids[g*2],kids[g*2+1]])if(child)await query("INSERT INTO guardian_profile_links(guardian_account_id,child_profile_id,relationship,status,verified_at) VALUES($1,$2,'parent','verified',now())",[u,child]);
  }
  const ent=(await query("SELECT e.id,e.tournament_id,e.player_id FROM tournament_entries e JOIN tournaments t ON t.id=e.tournament_id WHERE t.academy_id=$1 LIMIT 1",[dAcad])).rows[0] as {id:string;tournament_id:string;player_id:string}|undefined;
  if(ent)for(const [back,status,amount] of [[8,'paid',520000],[38,'paid',385000],[52,'paid',460000],[68,'paid',295000],[96,'paid',540000],[118,'paid',410000],[142,'paid',330000],[166,'paid',475000],[196,'paid',355000],[5,'created',350000]] as [number,string,number][])
   await query("INSERT INTO payments(id,academy_id,tournament_id,entry_id,account_id,amount_paise,currency,status,paid_at) VALUES(gen_random_uuid(),$1,$2,$3,$4,$7,'INR',$5,CASE WHEN $5='paid' THEN now()-($6||' days')::interval ELSE NULL END)",[dAcad,ent.tournament_id,ent.id,ent.player_id,status,String(back),amount]);
 }

// A coach who also umpires: the umpire page must appear whatever the base role.
await query("INSERT INTO tournament_staff(tournament_id,user_id,role,court_id) VALUES($1,$2,'umpire',$3)",[rrT,co2,t2]);
}
}
if(process.env.FIXTURE_COACH==='1'){
const cAcad=randomUUID(),cAdm=randomUUID(),cCoach=randomUUID();
await query("INSERT INTO academies(id,name,city) VALUES($1,'Coaching Test Academy','Bengaluru')",[cAcad]);
await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'coach-admin@example.test','Coaching Admin',$2,'academy_admin',$3),($4,'coach@example.test','Kavya Coach',$2,'coach',$3)",[cAdm,await hashPassword('Browser-test-only-password'),cAcad,cCoach]);
await query("INSERT INTO academy_subscriptions(id,academy_id,plan_id,status) VALUES($1,$2,'professional','active')",[randomUUID(),cAcad]);
const profs:string[]=[];
for(let i=0;i<3;i++){const u=randomUUID(),pr=randomUUID();profs.push(pr);await query(`INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')`,[u,`coachp${i+1}@example.test`,`Trainee Player ${i+1}`,await hashPassword('Browser-test-only-password')]);await query("INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,$3)",[pr,u,`Trainee Player ${i+1}`]);await query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,'badminton','active',$4,now())",[randomUUID(),cAcad,pr,cAdm])}
const bt=randomUUID();await query("INSERT INTO batches(id,academy_id,name,sport,coach_id,schedule_label,venue) VALUES($1,$2,'U-13 Table Tennis','table_tennis',$3,'Mon/Wed 5-6 PM','Court 2')",[bt,cAcad,cCoach]);
for(const pr of profs.slice(0,2))await query("INSERT INTO batch_members(id,batch_id,membership_id,added_by) SELECT $1,$2,id,$3 FROM academy_memberships WHERE profile_id=$4",[randomUUID(),bt,cAdm,pr]);
}
if(process.env.FIXTURE_HISTORY==='1'){
const hAcad=randomUUID(),hAdm=randomUUID(),hCoach=randomUUID(),hPar=randomUUID(),hKid=randomUUID(),hRR=randomUUID(),hOpen=randomUUID(),hDraw=randomUUID(),hBatch=randomUUID(),hMem=randomUUID(),hFam=randomUUID(),hFresh=randomUUID(),hClub=randomUUID();
const hHash=await hashPassword('Browser-test-only-password');
await query("INSERT INTO academies(id,name,city) VALUES($1,'History Test Academy','Bengaluru')",[hAcad]);
await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'history-admin@example.test','History Admin',$2,'academy_admin',$3),($4,'history-coach@example.test','Rekha',$2,'coach',$3)",[hAdm,hHash,hAcad,hCoach]);
await query("INSERT INTO academy_subscriptions(id,academy_id,plan_id,status) VALUES($1,$2,'professional','active')",[randomUUID(),hAcad]);
await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'history-parent@example.test','History Parent',$2,'parent')",[hPar,hHash]);
await query("INSERT INTO parent_profiles(account_id,name,location) VALUES($1,'History Parent','Bengaluru')",[hPar]);
await query("INSERT INTO player_profiles(id,display_name) VALUES($1,'Aarav Kumar')",[hKid]);
await query("INSERT INTO guardian_profile_links(guardian_account_id,child_profile_id,relationship,status,verified_at) VALUES($1,$2,'parent','verified',now())",[hPar,hKid]);
await query("INSERT INTO profile_sports(profile_id,sport_id) VALUES($1,'badminton')",[hKid]);
await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on) VALUES($1,$2,$3,'Winter League','badminton','round_robin','published','Court 1','2026-11-05'),($4,$2,$3,'Monsoon Open','badminton','single_elimination','published','Court 3','2026-12-10')",[hRR,hAcad,hAdm,hOpen]);
const opp:string[]=[];
for(let i=0;i<3;i++){const u=randomUUID();opp.push(u);await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,$2,$3,$4,'player')",[u,`history-rival${i+1}@example.test`,`Rival ${i+1}`,hHash]);await query("INSERT INTO tournament_entries(id,tournament_id,player_id,status) VALUES($1,$2,$3,'accepted')",[randomUUID(),hRR,u])}
await query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,status) VALUES($1,$2,$3,$4,'accepted')",[randomUUID(),hRR,hPar,hKid]);
await query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,status) VALUES($1,$2,$3,$4,'accepted')",[randomUUID(),hOpen,hPar,hKid]);
await query("INSERT INTO tournament_draws(id,tournament_id,format,status,created_by) VALUES($1,$2,'round_robin','active',$3)",[hDraw,hRR,hAdm]);
const[p1,p2,p3]=opp;
const ms:[number,number,string,string,number,number,string][]=[[1,1,hPar,p3,21,10,hPar],[1,2,p1,p2,19,21,p2],[2,1,hPar,p2,15,21,p2],[2,2,p3,p1,12,21,p1],[3,1,hPar,p1,21,18,hPar],[3,2,p2,p3,21,8,p2]];
for(const[r,pos,ma,mb,sa,sb,w]of ms)await query("INSERT INTO tournament_matches(id,draw_id,round,position,player_a,player_b,score_a,score_b,status,winner_id,played_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'completed',$9,now())",[randomUUID(),hDraw,r,pos,ma,mb,sa,sb,w]);
await query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,'badminton','active',$4,now())",[hMem,hAcad,hKid,hAdm]);
await query("INSERT INTO batches(id,academy_id,name,sport,coach_id,schedule_label,venue) VALUES($1,$2,'U-13 Table Tennis','table_tennis',$3,'Mon/Wed 5-6 PM','Court 2')",[hBatch,hAcad,hCoach]);
await query("INSERT INTO batch_members(id,batch_id,membership_id,added_by) VALUES($1,$2,$3,$4)",[randomUUID(),hBatch,hMem,hAdm]);
await query("INSERT INTO assessments(id,academy_id,profile_id,batch_id,coach_id,assessed_on,rating,strengths,focus) VALUES($1,$2,$3,$4,$5,'2026-10-10',4,'Fast footwork and steady clears','Net shots under pressure')",[randomUUID(),hAcad,hKid,hBatch,hCoach]);
await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'history-family@example.test','History Family',$2,'family',$3)",[hFam,hHash,hAcad]);
await query("INSERT INTO guardian_profile_links(guardian_account_id,child_profile_id,relationship,status,verified_at) VALUES($1,$2,'parent','verified',now())",[hFam,hKid]);
await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on) VALUES($1,$2,$3,'Summer Sprint','badminton','single_elimination','published','Court 5','2026-12-20')",[hFresh,hAcad,hAdm]);
await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on,entry_scope) VALUES($1,$2,$3,'Club Championship','badminton','round_robin','published','Court 2','2026-12-15','club')",[hClub,hAcad,hAdm]);
}
if(process.env.FIXTURE_PAYMENTS==='1'){
const pAcad=randomUUID(),pAcad2=randomUUID(),pAdm=randomUUID(),pPlay=randomUUID(),pProf=randomUUID(),pT=randomUUID(),pT2=randomUUID(),pT3=randomUUID(),pEntry=randomUUID(),pEntry2=randomUUID(),pEntry3=randomUUID();
const pHash=await hashPassword('Browser-test-only-password');
await query("INSERT INTO academies(id,name,city) VALUES($1,'Payments Test Academy','Bengaluru'),($2,'No-Gateway Academy','Mysuru')",[pAcad,pAcad2]);
await query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,'pay-admin@example.test','Payments Admin',$2,'academy_admin',$3)",[pAdm,pHash,pAcad]);
await query("INSERT INTO academy_subscriptions(id,academy_id,plan_id,status) VALUES($1,$2,'professional','active'),($3,$4,'professional','active')",[randomUUID(),pAcad,randomUUID(),pAcad2]);
await query("INSERT INTO app_users(id,email,display_name,password_hash,role) VALUES($1,'pay-player@example.test','Fee Player',$2,'player')",[pPlay,pHash]);
await query("INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,'Fee Player')",[pProf,pPlay]);
await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on,entry_fee_paise) VALUES($1,$2,$3,'Diwali Open','badminton','round_robin','published','Court 1','2026-11-15',50000),($4,$2,$3,'Monsoon Pairs','badminton','single_elimination','published','Court 2','2026-12-01',20000),($5,$6,$3,'Charity Cup','badminton','round_robin','published','Hall C','2026-12-20',15000)",[pT,pAcad,pAdm,pT2,pT3,pAcad2]);
await query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on,entry_fee_paise) VALUES($1,$2,$3,'Form Demo Open','badminton','single_elimination','published','Court 3','2026-12-28',0)",[randomUUID(),pAcad,pAdm]);
await query("INSERT INTO academy_payment_settings(academy_id,key_id,key_secret) VALUES($1,'rzp_test_DEMO1234','test-secret-demo')",[pAcad]);
await query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,status) VALUES($1,$2,$3,$4,'accepted'),($5,$6,$3,$4,'submitted'),($7,$8,$3,$4,'submitted')",[pEntry,pT,pPlay,pProf,pEntry2,pT2,pEntry3,pT3]);
await query("INSERT INTO payments(id,academy_id,tournament_id,entry_id,account_id,amount_paise,status,provider_order_id,provider_payment_id,receipt_no,paid_at) VALUES($1,$2,$3,$4,$5,50000,'paid','order_demoPAID1','pay_demoPAID1','RCPT-DEMOPAID01',now())",[randomUUID(),pAcad,pT,pEntry,pPlay]);
await query("INSERT INTO payments(id,academy_id,tournament_id,entry_id,account_id,amount_paise,status,provider_order_id) VALUES($1,$2,$3,$4,$5,20000,'created','order_demoOPEN1')",[randomUUID(),pAcad,pT2,pEntry2,pPlay]);
await query("INSERT INTO payments(id,academy_id,tournament_id,entry_id,account_id,amount_paise,status,error) VALUES($1,$2,$3,$4,$5,15000,'skipped_no_config','This academy has not connected its payment gateway yet. The entry is recorded and no payment was taken.')",[randomUUID(),pAcad2,pT3,pEntry3,pPlay]);
}
const server=createApp(undefined,pool).listen(3001,'127.0.0.1',()=>console.log('TEST FIXTURE READY'));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{server.close(()=>{void db.close().then(()=>process.exit(0))})});
