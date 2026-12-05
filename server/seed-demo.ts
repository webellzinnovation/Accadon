// Demo seed: CreaseLine + SmashCrafters fixture academies with one login per role.
// Idempotent: keyed by academy name and account email; re-running resets passwords
// to the supplied values and never duplicates rows. Passwords arrive via env vars
// only (see scripts/seed-demo.ts) and are never logged. TEST/DEMO data - the
// accounts use .test emails so they can never collide with a real customer.
import {randomUUID} from 'node:crypto';
import {hashPassword} from './live.js';

export interface Queryable{query(sql:string,params?:unknown[]):Promise<{rows:Record<string,unknown>[];rowCount?:number|null}>}
export type SeedPasswords=Record<string,string>;

interface AccountSpec{key:string;email:string;name:string;role:string;academy?:'creaseline'|'smashcrafters'}

// One login per role the December 5 plan calls for (assistant coach joins when
// the role exists; family is the academy parent login variant already in the product).
const ACCOUNTS:AccountSpec[]=[
 {key:'ADMIN_CREASELINE',email:'admin@creaseline.test',name:'CreaseLine Admin',role:'academy_admin',academy:'creaseline'},
 {key:'COACH_CREASELINE',email:'coach@creaseline.test',name:'Deepak Coach',role:'coach',academy:'creaseline'},
 {key:'ASSISTANT_CREASELINE',email:'assistant@creaseline.test',name:'Farhan Assistant',role:'assistant_coach',academy:'creaseline'},
 {key:'FAMILY_CREASELINE',email:'family@creaseline.test',name:'CreaseLine Family',role:'family',academy:'creaseline'},
 {key:'ORGANIZER_CREASELINE',email:'tournaments@creaseline.test',name:'CreaseLine Events',role:'organizer'},
 {key:'ADMIN_SMASHCRAFTERS',email:'admin@smashcrafters.test',name:'SmashCrafters Admin',role:'academy_admin',academy:'smashcrafters'},
 {key:'COACH_SMASHCRAFTERS',email:'coach@smashcrafters.test',name:'Meera Coach',role:'coach',academy:'smashcrafters'},
 {key:'ASSISTANT_SMASHCRAFTERS',email:'assistant@smashcrafters.test',name:'Ishaan Assistant',role:'assistant_coach',academy:'smashcrafters'},
 {key:'FAMILY_SMASHCRAFTERS',email:'family@smashcrafters.test',name:'SmashCrafters Family',role:'family',academy:'smashcrafters'},
 {key:'ORGANIZER_SMASHCRAFTERS',email:'tournaments@smashcrafters.test',name:'SmashCrafters Events',role:'organizer'},
 {key:'PARENT',email:'parent@accadon.test',name:'Rohit Kapoor',role:'parent'},
 {key:'PLAYER',email:'player@accadon.test',name:'Arjun Nair',role:'player'},
];

export const SEED_ENV_KEYS=ACCOUNTS.map(a=>`SEED_PW_${a.key}`);

async function academyId(q:Queryable,name:string,city:string):Promise<string>{
 const found=await q.query('SELECT id FROM academies WHERE name=$1',[name]);
 if(found.rows.length)return found.rows[0].id as string;
 const id=randomUUID();
 await q.query('INSERT INTO academies(id,name,city) VALUES($1,$2,$3)',[id,name,city]);
 return id;
}

async function accountId(q:Queryable,spec:AccountSpec,academyIds:Record<string,string>,password:string):Promise<string>{
 const hash=await hashPassword(password);
 const acad=spec.academy?academyIds[spec.academy]:null;
 const found=await q.query('SELECT id FROM app_users WHERE email=$1',[spec.email]);
 if(found.rows.length){
  await q.query('UPDATE app_users SET display_name=$2,password_hash=$3,role=$4,academy_id=$5,active=true WHERE email=$1',[spec.email,spec.name,hash,spec.role,acad]);
  return found.rows[0].id as string;
 }
 const id=randomUUID();
 await q.query('INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,$2,$3,$4,$5,$6)',[id,spec.email,spec.name,hash,spec.role,acad]);
 return id;
}

async function profileForAccount(q:Queryable,account:string,name:string):Promise<string>{
 const found=await q.query('SELECT id FROM player_profiles WHERE account_id=$1',[account]);
 if(found.rows.length)return found.rows[0].id as string;
 const id=randomUUID();
 await q.query('INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,$3)',[id,account,name]);
 return id;
}

async function standaloneProfile(q:Queryable,name:string):Promise<string>{
 const found=await q.query('SELECT id FROM player_profiles WHERE display_name=$1 AND account_id IS NULL',[name]);
 if(found.rows.length)return found.rows[0].id as string;
 const id=randomUUID();
 await q.query('INSERT INTO player_profiles(id,display_name) VALUES($1,$2)',[id,name]);
 return id;
}

async function membership(q:Queryable,academy:string,profile:string,sport:string,invitedBy:string){
 const found=await q.query('SELECT id FROM academy_memberships WHERE academy_id=$1 AND profile_id=$2 AND sport=$3',[academy,profile,sport]);
 if(found.rows.length)return;
 await q.query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,$4,'active',$5,now())",[randomUUID(),academy,profile,sport,invitedBy]);
}

async function guardianLink(q:Queryable,guardian:string,profile:string){
 const found=await q.query('SELECT 1 FROM guardian_profile_links WHERE guardian_account_id=$1 AND child_profile_id=$2',[guardian,profile]);
 if(found.rows.length)return;
 await q.query("INSERT INTO guardian_profile_links(guardian_account_id,child_profile_id,relationship,status,verified_at) VALUES($1,$2,'parent','verified',now())",[guardian,profile]);
}

async function tournament(q:Queryable,owner:string,academy:string|null,name:string,sport:string,format:string,venue:string,startsOn:string,scope:string){
 const found=await q.query('SELECT id FROM tournaments WHERE owner_id=$1 AND name=$2',[owner,name]);
 if(found.rows.length)return found.rows[0].id as string;
 const id=randomUUID();
 await q.query("INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on,entry_scope) VALUES($1,$2,$3,$4,$5,$6,'published',$7,$8,$9)",[id,academy,owner,name,sport,format,venue,startsOn,scope]);
 return id;
}

export async function seedDemo(q:Queryable,passwords:SeedPasswords):Promise<{accounts:string[]}>{
 for(const a of ACCOUNTS){
  const pw=passwords[a.key];
  if(typeof pw!=='string'||pw.length<12||pw.length>128)throw new Error(`Missing or invalid password for ${a.key} (12-128 chars required, supplied via environment).`);
 }
 const academyIds={
  creaseline:await academyId(q,'CreaseLine','Bengaluru'),
  smashcrafters:await academyId(q,'SmashCrafters','Bengaluru'),
 };
 for(const key of['creaseline','smashcrafters']){
  const plan=key==='creaseline'?'pro':'pro';
  await q.query("INSERT INTO academy_subscriptions(id,academy_id,plan_id,status) SELECT $1,$2,$3,'active' WHERE NOT EXISTS (SELECT 1 FROM academy_subscriptions WHERE academy_id=$2)",[randomUUID(),academyIds[key as keyof typeof academyIds],plan]);
 }
 const ids:Record<string,string>={};
 for(const a of ACCOUNTS)ids[a.key]=await accountId(q,a,academyIds,passwords[a.key]);
 for(const key of['ORGANIZER_CREASELINE','ORGANIZER_SMASHCRAFTERS']){
  await q.query("INSERT INTO organizer_subscriptions(id,organizer_id,plan_id,status,tournaments_credit) VALUES($1,$2,'free','trial',2) ON CONFLICT(organizer_id) DO NOTHING",[randomUUID(),ids[key]]);
 }
 // Parent with two linked kids; kids hold academy memberships.
 await q.query('INSERT INTO parent_profiles(account_id,name) VALUES($1,$2) ON CONFLICT(account_id) DO NOTHING',[ids.PARENT,'Rohit Kapoor']);
 const kidAarav=await standaloneProfile(q,'Aarav Kapoor');
 const kidDiya=await standaloneProfile(q,'Diya Kapoor');
 await guardianLink(q,ids.PARENT,kidAarav);
 await guardianLink(q,ids.PARENT,kidDiya);
 await membership(q,academyIds.creaseline,kidAarav,'cricket',ids.ADMIN_CREASELINE);
 await membership(q,academyIds.smashcrafters,kidDiya,'badminton',ids.ADMIN_SMASHCRAFTERS);
 // Independent player with his own profile and a membership.
 const arjun=await profileForAccount(q,ids.PLAYER,'Arjun Nair');
 await membership(q,academyIds.smashcrafters,arjun,'badminton',ids.ADMIN_SMASHCRAFTERS);
 // Family logins each see one linked child inside their own academy.
 const famClKid=await standaloneProfile(q,'Vihaan CreaseLine');
 await guardianLink(q,ids.FAMILY_CREASELINE,famClKid);
 await membership(q,academyIds.creaseline,famClKid,'cricket',ids.ADMIN_CREASELINE);
 const famScKid=await standaloneProfile(q,'Anaya SmashCrafters');
 await guardianLink(q,ids.FAMILY_SMASHCRAFTERS,famScKid);
 await membership(q,academyIds.smashcrafters,famScKid,'badminton',ids.ADMIN_SMASHCRAFTERS);
 // One training batch per academy, coached by the seeded coach.
 for(const[key,batchName,sport,coach,admin]of[['creaseline','U-13 Cricket','cricket',ids.COACH_CREASELINE,ids.ADMIN_CREASELINE],['smashcrafters','U-13 Badminton','badminton',ids.COACH_SMASHCRAFTERS,ids.ADMIN_SMASHCRAFTERS]]as const){
  const acad=academyIds[key];
  const found=await q.query('SELECT id FROM batches WHERE academy_id=$1 AND name=$2',[acad,batchName]);
  if(!found.rows.length)await q.query('INSERT INTO batches(id,academy_id,name,sport,coach_id,schedule_label,venue) VALUES($1,$2,$3,$4,$5,$6,$7)',[randomUUID(),acad,batchName,sport,coach,'Mon/Wed 5-6 PM','Court 1']);
 }
 // One club-scope tournament per academy plus one open event per organizer.
 await tournament(q,ids.ADMIN_CREASELINE,academyIds.creaseline,'CreaseLine Club Championship','cricket','round_robin','Main Ground','2027-01-15','club');
 await tournament(q,ids.ADMIN_SMASHCRAFTERS,academyIds.smashcrafters,'SmashCrafters Club Championship','badminton','round_robin','Hall A','2027-01-15','club');
 await tournament(q,ids.ORGANIZER_CREASELINE,null,'CreaseLine Open 2027','cricket','single_elimination','Main Ground','2027-02-05','open');
 await tournament(q,ids.ORGANIZER_SMASHCRAFTERS,null,'SmashCrafters Open 2027','badminton','single_elimination','Hall A','2027-02-12','open');
 return{accounts:ACCOUNTS.map(a=>`${a.role.padEnd(14)} ${a.email}`)};
}
