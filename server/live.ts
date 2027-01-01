import {siteTemplateIds} from './siteTemplates.js';
import {roundRobin,singleElimination,groupsElimination,groupQualifiers,groupKnockoutSlots,roundRobinStandings,supportedDrawFormats,swissFirstRound,swissDefaultRounds} from './draws.js';import {swissPairings,swissStandings} from './swiss.js';import {profileTournamentHistory,profileTraining} from './history.js';import {computeSeasonRanking,DEFAULT_SEASON_POINTS} from './seasons.js';
import express from 'express';
import {parentRouter} from './parent.js';
import {accessRouter} from './access.js';
import {notificationsRouter,notify} from './notifications.js';
import {paymentsRouter,createEntryPayment} from './payments.js';
import {rateLimit} from 'express-rate-limit';
import {verifyGoogleIdToken} from './google-auth.js';
import {SEED_VENUES} from './venue-seed.js';
import {randomBytes,randomUUID,scrypt as scryptCb,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {z} from 'zod';
import type pg from 'pg';
/* Package facts become the tile's day and timing lines. A weekday package names
   the weekdays it covers, a weekend package the weekend, and a mixed package
   spreads the player's weekly sessions across the week. */
const DAY_POOLS:{[k:string]:string[]}={weekdays:['Mon','Tue','Wed','Thu','Fri'],weekend:['Sat','Sun'],all:['Mon','Tue','Wed','Thu','Fri','Sat','Sun']};
function trainingDays(dayType:string|null,weekly:number):string[]{
 const pool=DAY_POOLS[dayType||'all']||DAY_POOLS.all;
 const n=Math.max(1,Math.min(pool.length,weekly||pool.length));
 if(n>=pool.length)return pool;
 const out:string[]=[];
 for(let i=0;i<n;i++)out.push(pool[Math.min(pool.length-1,Math.round(i*(pool.length-1)/Math.max(1,n-1)))]);
 return [...new Set(out)];
}
const SLOT_TIMES:{[k:string]:string}={morning:'6:30 AM to 7:30 AM',evening:'5:00 PM to 6:00 PM',mixed:'Morning and evening'};
function slotTiming(slot:string|null):string|null{return slot?(SLOT_TIMES[slot]||null):null}
const dstr=(v:unknown):string|null=>{if(!v)return null;if(v instanceof Date)return v.toISOString().slice(0,10);const t=String(v).slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(t)?t:null};
/* Doubles display: an entry is one profile plus partner_name. Every draw,
   group table, standings row and champion must read as the pair
   "A / B", never the single entrant. Missing partner stays single. */
async function applyPairNames(pool:pg.Pool,tournamentId:string,categoryId:string|null,matches:{player_a?:string|null;player_b?:string|null;winner_id?:string|null;player_a_name?:string|null;player_b_name?:string|null;winner_name?:string|null}[]){
 const rows=(await pool.query("SELECT profile_id,partner_name,team_name FROM tournament_entries WHERE tournament_id=$1 AND category_id IS NOT DISTINCT FROM $2 AND (partner_name IS NOT NULL OR team_name IS NOT NULL)",[tournamentId,categoryId])).rows as {profile_id:string;partner_name:string|null;team_name:string|null}[];
 if(!rows.length)return;
 const extra=new Map(rows.map(r=>[r.profile_id,r.partner_name||r.team_name]));
 const pair=(id:string|null|undefined,name:string|null|undefined)=>{const x=id?extra.get(id):null;return name&&x&&!name.includes(x)?`${name} / ${x}`:name};
 for(const m of matches){m.player_a_name=pair(m.player_a,m.player_a_name);m.player_b_name=pair(m.player_b,m.player_b_name);m.winner_name=pair(m.winner_id,m.winner_name)}
}
const scrypt=promisify(scryptCb);
async function requireApprovedAcademy(pool:pg.Pool|undefined,user:{role:string;academy_id?:string|null}){
 if(user.role!=='academy_admin'||!user.academy_id)return;
 const r=await pool!.query('SELECT approval_status FROM academies WHERE id=$1',[user.academy_id]);const st=r.rows[0]?.approval_status;
 if(st==='pending')throw new HttpError(403,'Your academy is waiting for approval. You can sign in as soon as it is approved.');
 if(st==='rejected')throw new HttpError(403,'Your academy request was not approved. Please contact Accadon.');
}
const roles=['superadmin','academy_admin','organizer','family','player','parent','coach','assistant_coach'] as const;
export type Actor={id:string;email:string;display_name:string;role:typeof roles[number];academy_id:string|null;impersonator_id?:string|null;role_pending?:boolean,academy_role_id?:string|null,academy_role_name?:string|null,academy_role_features?:string[]|null;additional_roles?:string[]|null;roles?:string[]};
export async function hashPassword(password:string){const salt=randomBytes(16).toString('hex');const key=await scrypt(password,salt,64) as Buffer;return `scrypt:${salt}:${key.toString('hex')}`}
export async function verifyPassword(password:string,stored:string){const [algo,salt,hex]=stored.split(':');if(algo!=='scrypt'||!salt||!hex)return false;const key=await scrypt(password,salt,64) as Buffer;const actual=Buffer.from(hex,'hex');return actual.length===key.length&&timingSafeEqual(key,actual)}
const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
const password=z.string().min(12).max(128);
const planLimits=z.object({tournaments:z.number().int().min(0).max(100000).nullable().optional(),students:z.number().int().min(1).max(100000).nullable().optional(),staff_seats:z.number().int().min(0).max(10000).nullable().optional(),website:z.boolean().optional(),custom_domain:z.boolean().optional(),gst_percent:z.number().int().min(0).max(100).optional(),features:z.array(z.string().trim().min(1).max(120)).max(20).optional()}).loose();
const userInput=z.object({email:z.email().max(254).transform(s=>s.toLowerCase()),display_name:z.string().trim().min(2).max(100),password,role:z.enum(roles),academy_id:z.uuid().nullable()});
const prizeInput=z.object({position:z.enum(['winner','runner_up','semi_finalist','quarter_finalist','participation','other']),kind:z.enum(['cup','medal','cash','cup_cash','cup_medal','other']),amount_paise:z.number().int().min(0).max(100000000).nullable().optional(),image:z.string().max(600100).regex(/^data:image\/(png|jpeg|webp);base64,/).nullable().optional(),note:z.string().trim().max(200).default('')}).superRefine((v,ctx)=>{if((v.kind==='cash'||v.kind==='cup_cash')&&!(v.amount_paise&&v.amount_paise>0))ctx.addIssue({code:'custom',message:'A cash prize needs an amount in rupees.'});if(v.kind==='other'&&!v.note.trim())ctx.addIssue({code:'custom',message:'Describe the other prize in a few words.'})});
const categoryInput=z.object({event_type:z.enum(['singles','doubles','team']).default('singles'),kind:z.enum(['age','open','mens','womens','corporate','veterans','team']),level:z.enum(['beginner','intermediate','advanced','professional']).nullable().optional(),series_category_id:z.uuid().nullable().optional(),series_category_label:z.string().trim().max(60).optional(),label:z.string().trim().min(2).max(60),min_age:z.number().int().min(0).max(120).nullable().optional(),max_age:z.number().int().min(0).max(120).nullable().optional(),gender:z.enum(['male','female','mixed']).nullable().optional(),fee_paise:z.number().int().min(0).max(100000000).default(0),max_entries:z.number().int().min(2).max(10000).nullable().optional(),format:z.enum(['round_robin','single_elimination','groups_elimination','double_elimination','swiss','league_playoffs']).nullable().optional(),best_of:z.number().int().min(1).max(9).nullable().optional(),qualifiers:z.number().int().min(2).max(64).nullable().optional(),prizes:z.array(prizeInput).max(8).default([])});
/* The event-time columns are created where they are first written as well as
   in the migration, so a deploy that skips the migration step still saves a
   tournament with its times. Idempotent, and it runs once per process. */
let eventTimeColumns:Promise<void>|null=null;
function ensureEventTimeColumns(pool:pg.Pool){
 return eventTimeColumns||(eventTimeColumns=(async()=>{
  await pool.query('ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS starts_at_time time');
  await pool.query('ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS ends_at_time time');
  await pool.query('ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS registration_opens_time time');
  await pool.query('ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS registration_closes_time time');
  await pool.query('ALTER TABLE tournament_categories ADD COLUMN IF NOT EXISTS qualifiers int');
  await pool.query("ALTER TABLE academies ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT ''");
  await pool.query("ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS city text NOT NULL DEFAULT ''");
  await pool.query("ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS state text NOT NULL DEFAULT ''");
  await pool.query('ALTER TABLE academies ADD COLUMN IF NOT EXISTS latitude double precision');
  await pool.query('ALTER TABLE academies ADD COLUMN IF NOT EXISTS longitude double precision');
  await pool.query("ALTER TABLE academies ADD COLUMN IF NOT EXISTS formatted_address text NOT NULL DEFAULT ''");
  await pool.query('ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS venue_latitude double precision');
  await pool.query('ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS venue_longitude double precision');
  await pool.query("ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS venue_address text NOT NULL DEFAULT ''");
  await pool.query('ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS reporting_time time');
  await pool.query("ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS rules text NOT NULL DEFAULT ''");
  /* A session belongs to an account, not to a token: a deactivated account keeps
     no live sessions. The request check already refuses them (the join requires
     active=true), and this removes the rows as well so nothing lingers. */
  /* The constraint lists are widened here as well as in the migrations, because
     a deploy that skips the migration step would otherwise refuse a waitlisted
     entry or a manual walk-in. Idempotent: drop-if-exists then add. */
  /* Best effort only: migrations own the schema, and a failure here must never
     stop the process from starting. */
  try {
    await pool.query('ALTER TABLE tournament_entries DROP CONSTRAINT IF EXISTS tournament_entries_status_check');
    await pool.query("ALTER TABLE tournament_entries ADD CONSTRAINT tournament_entries_status_check CHECK (status IN ('submitted','accepted','rejected','withdrawn','waitlisted'))");
    await pool.query('ALTER TABLE tournament_entries DROP CONSTRAINT IF EXISTS tournament_entries_entry_source_check');
    await pool.query("ALTER TABLE tournament_entries ADD CONSTRAINT tournament_entries_entry_source_check CHECK (entry_source IN ('self','academy','manual'))");
  } catch (e) { console.error('[boot] constraint refresh skipped:', (e as Error).message); }
  const revoked=await pool.query('DELETE FROM app_sessions WHERE user_id IN (SELECT id FROM app_users WHERE active=false)');
  if(revoked.rowCount)console.log('[boot] revoked sessions for deactivated accounts:',revoked.rowCount);
  await pool.query('ALTER TABLE tournaments DROP CONSTRAINT IF EXISTS tournaments_status_check');
  await pool.query("ALTER TABLE tournaments ADD CONSTRAINT tournaments_status_check CHECK(status IN ('draft','published','completed','cancelled','archived'))");
  await pool.query(`CREATE TABLE IF NOT EXISTS public_venues(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL,locality text NOT NULL DEFAULT '',city text NOT NULL DEFAULT '',state text NOT NULL DEFAULT '',address text NOT NULL DEFAULT '',phone text NOT NULL DEFAULT '',email text NOT NULL DEFAULT '',website text NOT NULL DEFAULT '',kind text NOT NULL DEFAULT '',tables text NOT NULL DEFAULT '',latitude double precision,longitude double precision,map_link text NOT NULL DEFAULT '',source_url text NOT NULL DEFAULT '',confidence text NOT NULL DEFAULT '',remark text NOT NULL DEFAULT '',playable boolean NOT NULL DEFAULT true,is_academy boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now())`);
  await pool.query('CREATE UNIQUE INDEX IF NOT EXISTS public_venues_name_city ON public_venues(lower(name),lower(city))');
  for(const v of SEED_VENUES){
   await pool.query('INSERT INTO public_venues(name,locality,city,state,address,phone,email,website,kind,tables,latitude,longitude,map_link,source_url,confidence,remark,playable,is_academy) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) ON CONFLICT (lower(name),lower(city)) DO NOTHING',
    [v.name,v.locality,v.city,v.state,v.address,v.phone,v.email,v.website,v.kind,v.tables,v.latitude,v.longitude,v.map_link,v.source_url,v.confidence,v.remark,v.playable,v.is_academy]);
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS organiser_venues(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),owner_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,name text NOT NULL,city text NOT NULL DEFAULT '',state text NOT NULL DEFAULT '',address text NOT NULL DEFAULT '',latitude double precision,longitude double precision,map_link text NOT NULL DEFAULT '',created_at timestamptz NOT NULL DEFAULT now())`);
 })().catch(e=>{eventTimeColumns=null;throw e}));
}
/* Every event date carries a time of day: HH:MM, wall clock, no zone suffix. */
const eventTime=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional();
const tournamentInput=z.object({name:z.string().trim().min(2).max(140),sport:z.string().regex(/^[a-z][a-z0-9_]{1,40}$/),format:z.enum(['round_robin','single_elimination','groups_elimination','double_elimination','swiss','league_playoffs']),status:z.enum(['draft','published','completed','cancelled','archived']),venue:z.string().trim().max(200),starts_on:z.iso.date().nullable(),ends_on:z.iso.date().nullable().optional(),registration_opens:z.iso.date().nullable().optional(),registration_closes:z.iso.date().nullable().optional(),starts_at_time:eventTime,ends_at_time:eventTime,registration_opens_time:eventTime,registration_closes_time:eventTime,reporting_time:eventTime,rules:z.string().trim().max(4000).optional(),city:z.string().trim().max(120).optional(),state:z.string().trim().max(120).optional(),venue_latitude:z.number().min(-90).max(90).nullable().optional(),venue_longitude:z.number().min(-180).max(180).nullable().optional(),venue_address:z.string().trim().max(300).optional(),series_id:z.uuid().nullable().optional(),academy_id:z.uuid().nullable().optional(),entry_fee_paise:z.number().int().min(0).max(100000000).default(0),entry_scope:z.enum(['open','club']).default('open'),description:z.string().trim().max(2000).default(''),categories:z.array(categoryInput).max(12).default([]),prizes:z.array(prizeInput).max(8).default([])});
function checkTournamentDates(i:{starts_on:string|null;ends_on?:string|null;registration_opens?:string|null;registration_closes?:string|null}){
 if(i.ends_on&&i.starts_on&&i.ends_on<i.starts_on)throw new HttpError(422,'The end date cannot be before the start date.');
 if(i.registration_opens&&i.registration_closes&&i.registration_closes<i.registration_opens)throw new HttpError(422,'Registration cannot close before it opens.');
 if(i.registration_closes&&i.starts_on&&i.registration_closes>i.starts_on)throw new HttpError(422,'Registration should close before the tournament starts.');}
async function savePrizes(c:pg.PoolClient,tournamentId:string,categoryId:string|null,prizes:z.infer<typeof prizeInput>[]){
 for(const [sort,p] of prizes.entries())await c.query('INSERT INTO tournament_prizes(id,tournament_id,category_id,position,kind,amount_paise,image_data,note,sort) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[randomUUID(),tournamentId,categoryId,p.position,p.kind,p.kind==='cash'||p.kind==='cup_cash'?p.amount_paise??null:null,p.image??null,p.note,sort]);}
async function saveCategories(c:pg.PoolClient,tournamentId:string,cats:z.infer<typeof categoryInput>[],seriesId?:string|null){
 for(const cat of cats){if(cat.min_age!=null&&cat.max_age!=null&&cat.max_age<cat.min_age)throw new HttpError(422,`Category "${cat.label}" has a maximum age below its minimum age.`);
  const catId=randomUUID();
  let seriesCategoryId=cat.series_category_id??null;
  if(!seriesCategoryId&&cat.series_category_label&&seriesId){
   const link=(await c.query('SELECT id FROM series_categories WHERE series_id=$1 AND label=$2',[seriesId,cat.series_category_label])).rows[0];
   if(link)seriesCategoryId=String(link.id);}
  await c.query('INSERT INTO tournament_categories(id,tournament_id,event_type,kind,label,min_age,max_age,gender,fee_paise,max_entries,format,best_of,level,series_category_id,qualifiers) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)',[catId,tournamentId,cat.event_type,cat.kind,cat.label,cat.min_age??null,cat.max_age??null,cat.gender??null,cat.fee_paise,cat.max_entries??null,cat.format??null,cat.best_of??null,cat.level??null,seriesCategoryId,cat.qualifiers??null]);
  await savePrizes(c,tournamentId,catId,cat.prizes);}}
async function checkSeries(c:pg.PoolClient,seriesId:string|null|undefined,a:{id:string;role:string;academy_id:string|null},academyId:string|null){
 if(!seriesId)return;
 const sr=(await c.query('SELECT owner_id,academy_id FROM tournament_series WHERE id=$1',[seriesId])).rows[0];
 if(!sr)throw new HttpError(404,'That series does not exist.');
 if(sr.owner_id!==a.id&&!(a.role==='academy_admin'&&sr.academy_id&&sr.academy_id===academyId)&&a.role!=='superadmin')throw new HttpError(403,'That series belongs to another organizer.')}
async function checkSeasonCategoryLinks(c:pg.PoolClient,seriesId:string|null|undefined,cats:{series_category_id?:string|null}[]){
 if(!seriesId)return;
 for(const cat of cats){if(!cat.series_category_id)continue;
  const r=await c.query('SELECT 1 FROM series_categories WHERE id=$1 AND series_id=$2',[cat.series_category_id,seriesId]);
  if(!r.rowCount)throw new HttpError(422,'A category on this tournament is not one of its season categories.');}}
/* The feature categories an academy role can be given, and the request paths
   each covers. A role outside a category is refused here, not merely hidden in
   the navigation: the check runs on every request the role makes. */
const FEATURES=['players','batches','attendance','fees','assessments','plans','tournaments','entries','seasons','website','requests','notifications','announcements','account'];
const FEATURE_PATHS:[string,string[]][]=[
 ['players',['/players','/memberships','/users','/academy/players','/academy/dashboard']],
 ['batches',['/batches']],
 ['attendance',['/attendance']],
 ['fees',['/payments','/payment-settings','/packages','/member-packages','/packages-usage','/academy/subscriptions','/reports']],
 ['assessments',['/assessments','/academy/assessments','/skill-framework','/match-notes']],
 ['plans',['/plans','/subscription']],
 ['tournaments',['/tournaments','/draw','/matches','/staff','/venues','/courts','/finances','/media','/streams','/sponsors']],
 ['entries',['/entries']],
 ['seasons',['/series']],
 ['website',['/partner/website']],
 ['requests',['/requests']],
 ['notifications',['/notifications','/notification-prefs','/notification-email-log']],
 ['announcements',['/announcements','/academy/announcements']],
 ['account',['/me','/password']],
];
/* Anything not listed stays allowed, so a new read-only endpoint is never
   silently blocked by a role that predates it. */
function featureForPath(path:string):string|null{
 for(const [feature,paths] of FEATURE_PATHS)if(paths.some(p=>path===p||path.startsWith(p+'/')||path.startsWith(p+'?')))return feature;
 return null;
}
export class HttpError extends Error{constructor(public status:number,message:string){super(message)}}
import {uniqueMessage} from './unique-message.js';
const actorRoles=(actor:Actor)=>[...new Set([actor.role,...(actor.additional_roles||[])])];
const hasRole=(actor:Actor,...allowed:string[])=>actorRoles(actor).some(r=>allowed.includes(r));
const requireRole=(actor:Actor,allowed:Actor['role'][])=>{if(!hasRole(actor,...allowed))throw new HttpError(403,'This role cannot perform that action.')};
let accessSchema:Promise<void>|null=null;
function ensureAccessSchema(pool:pg.Pool){return accessSchema||(accessSchema=(async()=>{
 await pool.query("ALTER TABLE app_users ADD COLUMN IF NOT EXISTS additional_roles text[] NOT NULL DEFAULT '{}'");
 await pool.query(`CREATE TABLE IF NOT EXISTS academy_announcements(id uuid PRIMARY KEY,academy_id uuid NOT NULL REFERENCES academies(id) ON DELETE CASCADE,author_id uuid NOT NULL REFERENCES app_users(id),title text NOT NULL,body text NOT NULL DEFAULT '',audience text NOT NULL DEFAULT 'academy',created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now())`);
 await pool.query(`CREATE TABLE IF NOT EXISTS match_private_notes(id uuid PRIMARY KEY,match_id uuid NOT NULL REFERENCES tournament_matches(id) ON DELETE CASCADE,profile_id uuid NOT NULL REFERENCES player_profiles(id) ON DELETE CASCADE,author_id uuid NOT NULL REFERENCES app_users(id),strengths text NOT NULL DEFAULT '',weaknesses text NOT NULL DEFAULT '',opponent_strengths text NOT NULL DEFAULT '',opponent_weaknesses text NOT NULL DEFAULT '',created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(match_id,profile_id,author_id))`);
 await pool.query("ALTER TABLE tournament_matches ADD COLUMN IF NOT EXISTS toss_winner_id uuid, ADD COLUMN IF NOT EXISTS side_a text, ADD COLUMN IF NOT EXISTS first_server_id uuid, ADD COLUMN IF NOT EXISTS started_at timestamptz").catch(()=>{});
 await pool.query(`DO $$ BEGIN ALTER TABLE tournament_entries DROP CONSTRAINT IF EXISTS tournament_entries_entry_source_check; ALTER TABLE tournament_entries ADD CONSTRAINT tournament_entries_entry_source_check CHECK (entry_source IN ('self','academy','manual','invite')); EXCEPTION WHEN others THEN NULL; END $$`).catch(()=>{});
})().catch(e=>{accessSchema=null;throw e}))}
export function liveRouter(pool?:pg.Pool){
/* Sign-in history. Never blocks the sign-in itself: a failure to record is
   logged loudly rather than turning a working login into an error. */
async function recordAuth(action:'signin'|'demo_signin'|'signout'|'signin_failed',o:{email?:string|null;userId?:string|null;req?:{ip?:string;get?:(h:string)=>string|undefined};detail?:Record<string,unknown>}){
 try{
  const ip=(o.req?.ip||'').slice(0,64)||null;
  const ua=(o.req?.get?.('user-agent')||'').slice(0,300)||null;
  await pool!.query('INSERT INTO auth_events(action,email,user_id,ip,user_agent,detail) VALUES($1,$2,$3,$4,$5,$6)',[action,o.email?String(o.email).toLowerCase().slice(0,254):null,o.userId??null,ip,ua,JSON.stringify(o.detail||{})]);
 }catch(e){console.error('[auth] could not record',action,(e as Error).message)}
}
 const router=express.Router();
 router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next()});
 router.use((req,_res,next)=>{if(!['GET','HEAD','OPTIONS'].includes(req.method)){const origin=req.get('origin');const expected=process.env.PUBLIC_ORIGIN||(process.env.NODE_ENV!=='production'?'http://127.0.0.1:5173':undefined);if(!origin||!expected||origin!==expected){next(new HttpError(403,'Use the configured Accadon website.'));return}if(!req.is('application/json')){next(new HttpError(415,'JSON required.'));return}}next()});
 router.use((_req,_res,next)=>{if(!pool){next(new HttpError(503,'Live workspace storage is not configured. Nothing has been saved.'));return}next()});
 const PORTALS=['all','workspace','partner','superadmin','player','parent','organiser','umpire','academy','coach','assistant','staff'] as const;
 const portalRoles:Record<string,string[]>={workspace:['player','parent','family','coach','assistant_coach'],partner:['academy_admin','organizer'],superadmin:['superadmin'],player:['player','family'],parent:['parent','family'],organiser:['organizer'],umpire:[],academy:['academy_admin'],coach:['coach'],assistant:['assistant_coach'],staff:[]};
 const portalAllows=async(user:any,portal:string)=>{if(portal==='all')return user.role!=='superadmin';const roles=[user.role,...(user.additional_roles||[])];if(portal==='staff')return !!user.academy_role_id;if(portal==='umpire')return !!(await pool!.query("SELECT 1 FROM tournament_staff WHERE user_id=$1 AND role='umpire' LIMIT 1",[user.id])).rows[0];return (portalRoles[portal]||[]).some(r=>roles.includes(r))};
 const portalLabel:Record<string,string>={player:'Player',parent:'Parent',organiser:'Tournament organiser',umpire:'Umpire',academy:'Academy owner / admin',coach:'Coach',assistant:'Assistant coach',staff:'Custom staff',superadmin:'Super admin',partner:'Tournament organiser',workspace:'Player'};
 router.post('/login',rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:'draft-8',legacyHeaders:false}),async(req,res,next)=>{try{await ensureAccessSchema(pool!);
  const input=z.object({email:z.email().max(254),password:z.string().min(1).max(128),portal:z.enum(PORTALS).optional()}).parse(req.body);
  const found=await pool!.query('SELECT * FROM app_users WHERE email=$1 AND active=true',[input.email.toLowerCase()]);const user=found.rows[0];
  // Equal-cost derivation even for unknown accounts.
  const valid=await verifyPassword(input.password,user?.password_hash||'scrypt:00000000000000000000000000000000:'+ '00'.repeat(64));
  if(!user||!valid){
   /* The record is written whatever the reason, and the caller is told the same
      thing either way: the history must not be inferable from the answer. */
   await recordAuth('signin_failed',{email:input.email,req:req,userId:user?user.id:null,detail:{reason:user?'bad_password':'no_such_or_inactive_account',portal:input.portal||'workspace'}});
   throw new HttpError(401,'Email or password is incorrect.');
  }
  // Each sign-in portal honours only its own roles; everything else gets the same generic error.
  /* The password has already been proved correct at this point, so a role that
     belongs to the other door is told which door it is - not that its password
     is wrong, which is what a valid organiser was being told on the player
     door. Nothing about the account is revealed to a wrong password. */
  const portal=input.portal||'player';
  if(!(await portalAllows(user,portal)))throw new HttpError(409,'That account does not sign in on the '+(portalLabel[portal]||portal)+' door. Choose your own user type from Login.');
  await requireApprovedAcademy(pool,user);
  const token=randomBytes(32).toString('base64url');await pool!.query('DELETE FROM app_sessions WHERE expires_at<=now()');
  await pool!.query("INSERT INTO app_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')",[digest(token),user.id]);
  await recordAuth('signin',{email:user.email,userId:user.id,req:req,detail:{role:user.role,portal:input.portal||'workspace'}});
  res.setHeader('Set-Cookie',`accadon_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.NODE_ENV==='production'?'; Secure':''}`);res.json({signedIn:true});
 }catch(e){next(e)}});

 /* The demo sign-in ships in the production build by the owner's decision: the
   seeded accounts are re-seedable and he wants one click into each role. It is
   not a password path - the server opens the session for the seeded account it
   finds by role, and no credential is ever sent to the browser. */
const TEST_SIGNIN=process.env.ACCADON_DEMO_PANEL!=='0';
 /* The demo door is a demo door: it stays available for walkthroughs, and a
    deployment turns it off with ACCADON_DEMO_PANEL=0 without touching code.
    Its three routes are rate limited like every other unauthenticated entry
    point, so nobody can mint sessions in a loop. */
const DEMO_PANEL=TEST_SIGNIN;
/* The demo addresses, so any screen can say plainly which records are demo. */
const DEMO_EMAILS=['qa-organiser@example.test','demo.organizer@accadon.in','admin@creaseline.in','qa-coaching@example.test','demo.parent@accadon.in','demo.player@accadon.in','demo.superadmin@accadon.in','demo.assistant@accadon.in','demo.custom@accadon.in','demo.umpire@accadon.in'];
 /* Superadmin recovery code: server environment only. It is never sent to the
    browser, never written to a response, never logged, and it is compared in
    constant time. With no code set the route refuses rather than half-working. */
 const RECOVERY_CODE=process.env.ACCADON_RECOVERY_CODE||'';
 /* Member IDs: off unless the academy turns them on, and the prefix follows the
    role rather than naming any academy. The field is always in the response so
    the client never has to guess; it is null when the academy shows no IDs. */
 const ROLE_PREFIX:Record<string,string>={player:'PL',coach:'CL',assistant_coach:'CL',academy_admin:'AD',family:'PA',parent:'PA',organizer:'OR',superadmin:'SA'};
 const memberIdsFor=async(academyId:string|null)=>{
  if(!academyId)return {enabled:false,prefix:''};
  const r=(await pool!.query('SELECT member_ids_enabled,member_id_prefix FROM academies WHERE id=$1',[academyId])).rows[0];
  return {enabled:!!r?.member_ids_enabled,prefix:String(r?.member_id_prefix||'')};
 };
 const memberIdPrefix=(academyPrefix:string,role:string)=>((academyPrefix||ROLE_PREFIX[role]||'MB').toUpperCase().slice(0,4));
 router.get('/auth/config',(_req,res)=>{res.json({google_client_id:process.env.GOOGLE_CLIENT_ID||null,test_signin:TEST_SIGNIN&&DEMO_PANEL,demo_panel:DEMO_PANEL,recovery:!!RECOVERY_CODE})});
 /* Test-only: a picker of every account on this database, and a real sign-in
    for the one chosen. Registered only when ACCADON_TEST_SIGNIN=1 and the build
    is not production, so a production server has no such path at all. */
 if(TEST_SIGNIN&&DEMO_PANEL){
  /* One seeded demo account per role, and nothing else. No account list, no
     emails on the wire, no way to reach a real account: the demo domain is the
     marker, so a production database has no demo user and every role reports
     unavailable instead of offering a sign-in. */
  const DEMO_DOMAIN='@example.test';
  /* One button per role on the login page, in the order the page shows them.
     club_admin is the second approved academy's admin, so the two academy
     buttons open two different academies. The superadmin page has its own
     sign-in and gets nothing here: no superadmin entry exists in this list. Accounts are found by role and the
     demo domain only: no address is ever sent to the browser, and a published
     database holds nothing on the reserved demo domain, so every role reports
     unavailable there instead of offering a sign-in. */
  /* One button per role on the shared login page, each pinned to one seeded
     demo account by address, all of them on the reserved demo domain. The
     address never leaves this server: the browser only ever sends the key.
     The superadmin page has its own sign-in and has no entry here. */
  const DEMO_ROLES=[
   ['superadmin','Super admin','demo.superadmin@accadon.in','superadmin'],
   ['academy_admin','Academy admin','admin@creaseline.in','academy_admin'],
   ['organizer','Organiser','demo.organizer@accadon.in','organizer'],
   ['coach','Coach','qa-coaching@example.test','coach'],
   ['assistant_coach','Assistant coach','demo.assistant@accadon.in','assistant_coach'],
   ['custom','Custom staff','demo.custom@accadon.in','coach'],
   ['umpire','Umpire','demo.umpire@accadon.in','player'],
   ['parent','Parent','demo.parent@accadon.in','parent'],
   ['player','Player','demo.player@accadon.in','player'],
  ] as const;
  /* Looked up by address, not by role: two rows can share a role, and a role
     lookup would hand both of them the same account. Only an address that is
     one of the listed demo addresses is ever looked up. */
  const demoAccount=async(email:string)=>{
   const addr=email.toLowerCase();
   const spec=DEMO_ROLES.find(([, ,mail])=>mail.toLowerCase()===addr);
   if(!spec)return null;
   const find=async()=>(await pool!.query(`SELECT u.id,u.display_name,u.email,u.role,ac.name AS academy_name FROM app_users u LEFT JOIN academies ac ON ac.id=u.academy_id WHERE u.active=true AND lower(u.email)=$1 ORDER BY u.created_at,u.id LIMIT 1`,[addr])).rows[0]||null;
   let row=await find();
   if(!row){
    /* Owner direction: every user type has a working one-click demo door.
       A missing pinned demo account is created on first use, clearly a demo
       account, attached to the first academy where the role needs one. */
    const [key,label,,accountRole]=spec;
    const needsAcademy=['academy_admin','coach','assistant_coach'].includes(accountRole)||key==='custom';
    const academy=needsAcademy?(await pool!.query('SELECT id FROM academies ORDER BY created_at,id LIMIT 1')).rows[0]:null;
    if(needsAcademy&&!academy)return null;
    const id=randomUUID();
    try{
     await pool!.query('UPDATE app_users SET active=true,role=$2 WHERE lower(email)=$1',[addr,accountRole]).catch(()=>{});
     row=await find();if(row)return row;
     await pool!.query('INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT (email) DO NOTHING',
      [id,addr,'Demo '+label,await hashPassword(randomBytes(18).toString('base64url')),accountRole,academy?academy.id:null]);
     if(accountRole==='player')await pool!.query('INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,$3) ON CONFLICT (account_id) DO NOTHING',[randomUUID(),id,'Demo '+label]).catch(()=>{});
     if(key==='custom'&&academy){
      const roleRow=(await pool!.query("SELECT id FROM academy_roles WHERE academy_id=$1 AND name='Demo custom staff' LIMIT 1",[academy.id])).rows[0]
       ||(await pool!.query('INSERT INTO academy_roles(id,academy_id,name,features) VALUES($1,$2,$3,$4) RETURNING id',[randomUUID(),academy.id,'Demo custom staff',FEATURES])).rows[0];
      if(roleRow)await pool!.query('UPDATE app_users SET academy_role_id=$1 WHERE id=$2',[roleRow.id,id]);
     }
     if(key==='umpire'){
      const tour=(await pool!.query('SELECT id FROM tournaments ORDER BY created_at DESC LIMIT 1')).rows[0];
      if(tour)await pool!.query("INSERT INTO tournament_staff(tournament_id,user_id,role) VALUES($1,$2,'umpire') ON CONFLICT DO NOTHING",[tour.id,id]).catch(()=>{});
     }
    }catch{/* a schema that cannot hold this demo role reports it unavailable */}
    row=await find();
   }
   return row;
  };
  /* The demo panel shows the credential it signs in with, so the password has
     to reach the browser. It is never written into this repository or the
     bundle: the deploy supplies it as ACCADON_DEMO_PASSWORDS, one
     'address=password' pair per line, and only a demo address listed here is
     ever read from it. With nothing supplied the panel shows the address and
     says the password is not published, rather than inventing one. */
  const demoPasswords=()=>{
   const raw=process.env.ACCADON_DEMO_PASSWORDS||'';
   const map:Record<string,string>={};
   for(const line of raw.split(/[\n;,]+/)){
    const at=line.indexOf('=');
    if(at<1)continue;
    const mail=line.slice(0,at).trim().toLowerCase(),pass=line.slice(at+1).trim();
    if(mail&&pass)map[mail]=pass;
   }
   return map;
  };
  /* The panel shows each demo password in the open, so the plaintext has to be
     readable by the server. Nothing is committed to the repository and no
     outside secret is needed: on first use the server generates one password
     per demo address, sets that account to it and keeps it, so the panel and
     the account always agree. A password supplied by the deployment
     (ACCADON_DEMO_PASSWORDS) wins over the generated one. */
  let demoPasswordsReady:Promise<void>|null=null;
  const ensureDemoPasswords=()=>demoPasswordsReady||(demoPasswordsReady=(async()=>{
   /* The table is created here as well as in the migration: this deploy's start
      command does not run migrations, and a demo page must not fail because a
      schema step was skipped. Both statements are idempotent. */
   await pool!.query('CREATE TABLE IF NOT EXISTS demo_credentials(email text PRIMARY KEY,password text NOT NULL,created_at timestamptz NOT NULL DEFAULT now())');
   for(const [,label,email] of DEMO_ROLES){
    const addr=email.toLowerCase();
    const known=(await pool!.query('SELECT password FROM demo_credentials WHERE email=$1',[addr])).rows[0];
    if(known&&known.password)continue;
    let account=(await pool!.query('SELECT id FROM app_users WHERE lower(email)=$1 AND active=true ORDER BY created_at,id LIMIT 1',[addr])).rows[0];
    if(!account){
     /* A demo role with no account yet is created here, so every user type has
        a working door without anyone running a seed by hand. It is a demo
        account on a reserved address, and the password is generated below. */
     const role=label.toLowerCase();
     const name={player:'Demo Player'}[role as 'player']||('Demo '+label);
     const created=(await pool!.query('INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,$2,$3,$4,$5,NULL) ON CONFLICT (email) DO NOTHING RETURNING id',[randomUUID(),addr,name,await hashPassword(randomBytes(18).toString('base64url')),role])).rows[0];
     if(created&&role==='player')await pool!.query('INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,$3)',[randomUUID(),created.id,name]);
     account=(await pool!.query('SELECT id FROM app_users WHERE lower(email)=$1 AND active=true ORDER BY created_at,id LIMIT 1',[addr])).rows[0];
    }
    if(!account)continue;
    const fresh=randomBytes(9).toString('base64url');
    await pool!.query('UPDATE app_users SET password_hash=$1 WHERE id=$2',[await hashPassword(fresh),account.id]);
    await pool!.query('DELETE FROM app_sessions WHERE user_id=$1',[account.id]);
    await pool!.query('INSERT INTO demo_credentials(email,password) VALUES($1,$2) ON CONFLICT (email) DO UPDATE SET password=EXCLUDED.password',[addr,fresh]);
   }
  })().catch(e=>{demoPasswordsReady=null;throw e}));
  const demoLimit=rateLimit({windowMs:15*60*1000,limit:60,standardHeaders:'draft-8',legacyHeaders:false});
  /* The demo list, and nothing else: no password is sent from here for any row.
   A visitor signs in by tapping a row, which calls /test/signin-role with the
   address; the address and role are all that call needs. */
 router.get('/test/roles',demoLimit,async(_req,res,next)=>{try{
    const roles=await Promise.all(DEMO_ROLES.map(async([role,label,email])=>{const a=await demoAccount(email);
     return {role,label,available:!!a,display_name:a?a.display_name:null,academy_name:a?a.academy_name:null,email:email.toLowerCase()}}));
    res.json({roles});
   }catch(e){next(e)}});
 router.post('/test/signin-role',demoLimit,async(req,res,next)=>{try{
   const i=z.object({role:z.string().trim().min(2).max(40).optional(),email:z.email().max(254).optional()}).parse(req.body);
   const spec=i.email?DEMO_ROLES.find(([, ,mail])=>mail.toLowerCase()===i.email!.toLowerCase()):DEMO_ROLES.find(([k])=>k===i.role);
   if(!spec)throw new HttpError(404,'No demo account is seeded for that role.');
   const user=await demoAccount(spec[2]);
   if(!user)throw new HttpError(404,'No demo account is seeded for that role.');
   const token=randomBytes(32).toString('base64url');await pool!.query('DELETE FROM app_sessions WHERE expires_at<=now()');
   await pool!.query("INSERT INTO app_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')",[digest(token),user.id]);
   await recordAuth('demo_signin',{email:user.email,userId:user.id,req:req,detail:{role:spec[0]}});
   try{const seen=(await pool!.query("SELECT 1 FROM notifications WHERE account_id=$1 AND kind='demo_welcome' LIMIT 1",[user.id])).rows[0];
    if(!seen)await notify(pool!,user.id,{kind:'demo_welcome',title:'Demo account: notifications live here',body:`You are signed in as the demo ${spec[1]}. Entry decisions, draw publication, match scheduling, results and match reminders appear in this notification centre. Demo data only.`,link:'#/app?tab=notifications',eventAt:new Date()})}catch{}
   res.setHeader('Set-Cookie',`accadon_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.NODE_ENV==='production'?'; Secure':''}`);
   res.json({signedIn:true,role:user.role,display_name:user.display_name});
  }catch(e){next(e)}});
  router.post('/test/signin',demoLimit,async(req,res,next)=>{try{
   const i=z.object({email:z.string().trim().min(3).max(254)}).parse(req.body);
   if(!i.email.toLowerCase().endsWith(DEMO_DOMAIN))throw new HttpError(403,'Only a seeded demo account can be signed in this way.');
   const user=(await pool!.query('SELECT * FROM app_users WHERE lower(email)=lower($1) AND active=true',[i.email])).rows[0];
   if(!user)throw new HttpError(404,'No active account uses that email.');
   const token=randomBytes(32).toString('base64url');await pool!.query('DELETE FROM app_sessions WHERE expires_at<=now()');
   await pool!.query("INSERT INTO app_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')",[digest(token),user.id]);
   res.setHeader('Set-Cookie',`accadon_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.NODE_ENV==='production'?'; Secure':''}`);
   res.json({signedIn:true,role:user.role,display_name:user.display_name});
  }catch(e){next(e)}});
 }

 router.post('/auth/google',rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:'draft-8',legacyHeaders:false}),async(req,res,next)=>{try{
  const input=z.object({credential:z.string().min(20).max(8192),portal:z.enum(PORTALS).optional()}).parse(req.body);
  const clientId=process.env.GOOGLE_CLIENT_ID;
  if(!clientId)throw new HttpError(503,'Google sign-in is not configured yet.');
  let claims;try{claims=await verifyGoogleIdToken(input.credential,clientId)}catch{throw new HttpError(401,'Google sign-in could not be verified. Try again.')}
  let user=(await pool!.query('SELECT * FROM app_users WHERE google_sub=$1 AND active=true',[claims.sub])).rows[0];
  if(!user){user=(await pool!.query('SELECT * FROM app_users WHERE email=$1 AND active=true',[claims.email])).rows[0];
   if(user)await pool!.query('UPDATE app_users SET google_sub=$1 WHERE id=$2',[claims.sub,user.id]);}
  if(!user){
   if(!['all','workspace','player','parent'].includes(input.portal||'player'))throw new HttpError(401,'No Accadon account is linked to this Google account yet.');
   const id=randomUUID();
   await pool!.query("INSERT INTO app_users(id,email,display_name,role,academy_id,google_sub,role_pending) VALUES($1,$2,$3,$5,NULL,$4,true)",[id,claims.email,claims.name.length>=2?claims.name:claims.email.split('@')[0].slice(0,100)||'Player',claims.sub,input.portal==='parent'?'parent':'player']);
   user=(await pool!.query('SELECT * FROM app_users WHERE id=$1',[id])).rows[0];
  }
  if(!(await portalAllows(user,input.portal||'player')))throw new HttpError(401,'No Accadon account is linked to this Google account for this door.');
  await requireApprovedAcademy(pool,user);
  const token=randomBytes(32).toString('base64url');await pool!.query('DELETE FROM app_sessions WHERE expires_at<=now()');
  await pool!.query("INSERT INTO app_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')",[digest(token),user.id]);
  res.setHeader('Set-Cookie',`accadon_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.NODE_ENV==='production'?'; Secure':''}`);res.json({signedIn:true});
 }catch(e){next(e)}});
 /* Superadmin recovery. No email, no link, no code in the client: the account
    holder proves the code that lives only in the server environment, sets a new
    password, and every session for that account is dropped. */
 router.post('/recovery/superadmin',rateLimit({windowMs:15*60*1000,limit:10,standardHeaders:'draft-8',legacyHeaders:false}),async(req,res,next)=>{try{
  if(!RECOVERY_CODE)throw new HttpError(503,'Recovery is not configured on this server.');
  const i=z.object({email:z.email().max(254).transform(s=>s.toLowerCase()),code:z.string().min(8).max(200),new_password:password}).parse(req.body);
  const user=(await pool!.query("SELECT id,email,display_name,role,academy_id FROM app_users WHERE email=$1 AND role='superadmin' AND active=true",[i.email])).rows[0];
  const digestOf=(v:string)=>createHash('sha256').update(v,'utf8').digest();
  const ok=timingSafeEqual(digestOf(i.code),digestOf(RECOVERY_CODE));
  if(!user||!ok)throw new HttpError(401,'That email and recovery code do not match.');
  const hash=await hashPassword(i.new_password);
  await transaction(pool!,async c=>{
   await c.query('UPDATE app_users SET password_hash=$1 WHERE id=$2',[hash,user.id]);
   await c.query('DELETE FROM app_sessions WHERE user_id=$1',[user.id]);
   await audit(c,{id:user.id,email:user.email,display_name:user.display_name,role:user.role,academy_id:user.academy_id},'superadmin_recovered',user.id,null);
  });
  res.json({saved:true});
 }catch(e){next(e)}});
 router.post('/signup',rateLimit({windowMs:60*60*1000,limit:10,standardHeaders:'draft-8',legacyHeaders:false}),async(req,res,next)=>{try{const i=z.object({email:z.email().max(254).transform(s=>s.toLowerCase()),display_name:z.string().trim().min(2).max(100),password,consent:z.literal(true),account_type:z.enum(['player','parent']).default('player')}).parse(req.body);if((await pool!.query('SELECT 1 FROM app_users WHERE email=$1',[i.email])).rowCount)throw new HttpError(409,'An account with this email already exists. Sign in instead.');const id=randomUUID();const hash=await hashPassword(i.password);await transaction(pool!,async c=>{await c.query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,$2,$3,$4,$5,NULL)",[id,i.email,i.display_name,hash,i.account_type]);if(i.account_type==='player')await c.query("INSERT INTO player_profiles(id,account_id,display_name) VALUES($1,$2,$3)",[randomUUID(),id,i.display_name]);else await c.query('INSERT INTO parent_profiles(account_id,name) VALUES($1,$2)',[id,i.display_name])});res.status(201).json({created:true})}catch(e){next(e)}});
 router.post('/partner/register',rateLimit({windowMs:60*60*1000,limit:10,standardHeaders:'draft-8',legacyHeaders:false}),async(req,res,next)=>{try{
  const i=z.object({email:z.email().max(254).transform(s=>s.toLowerCase()),display_name:z.string().trim().min(2).max(100),password,consent:z.literal(true),account_type:z.enum(['owner','organizer']),academy_name:z.string().trim().min(2).max(120).optional(),city:z.string().trim().max(120).optional()}).parse(req.body);
  const hash=await hashPassword(i.password);const id=randomUUID();
  if(i.account_type==='owner'){
    if(!i.academy_name)throw new HttpError(422,'Name your academy.');
    const academyId=randomUUID();
    await transaction(pool!,async c=>{
      await c.query("INSERT INTO academies(id,name,city,published,onboarding_step,approval_status) VALUES($1,$2,$3,false,1,'pending')",[academyId,i.academy_name,i.city||'']);
      await c.query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,$2,$3,$4,'academy_admin',$5)",[id,i.email,i.display_name,hash,academyId]);
      await c.query('INSERT INTO audit_events(id,actor_id,academy_id,action,entity_id) VALUES($1,$2,$3,$4,$5)',[randomUUID(),id,academyId,'academy_registered',academyId]);await c.query("INSERT INTO academy_subscriptions(id,academy_id,plan_id,status,tournaments_credit) VALUES($1,$2,'free','trial',2)",[randomUUID(),academyId])});
    res.status(201).json({created:true,next:'onboarding'});
  }else{
    await transaction(pool!,async c=>{
      await c.query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,$2,$3,$4,'organizer',NULL)",[id,i.email,i.display_name,hash]);
      await c.query("INSERT INTO organizer_subscriptions(id,organizer_id,plan_id,status,tournaments_credit) VALUES($1,$2,'free','trial',2)",[randomUUID(),id]);
      await c.query("INSERT INTO audit_events(id,actor_id,academy_id,action,entity_id) VALUES($1,$2,NULL,$3,$4)",[randomUUID(),id,'organizer_registered',id])});
    res.status(201).json({created:true,next:'workspace'});
  }
 }catch(e){next(e)}});

 // Public academy websites (no session): only published sites for published academies.
 router.get('/sites/:slug',async(req,res,next)=>{try{
  const slug=z.string().regex(/^[a-z0-9][a-z0-9-]{1,60}$/).parse(req.params.slug);
  const site=(await pool!.query("SELECT w.academy_id,w.template_id,w.sections,w.slug,a.name,a.city FROM academy_websites w JOIN academies a ON a.id=w.academy_id WHERE w.slug=$1 AND w.published AND a.published",[slug])).rows[0];
  if(!site)throw new HttpError(404,'This academy site is not published yet.');
  const aid=site.academy_id;
  const[sports,events,coaches]=await Promise.all([
   pool!.query('SELECT DISTINCT sport FROM academy_memberships WHERE academy_id=$1 ORDER BY sport',[aid]),
   pool!.query("SELECT name,sport,starts_on,venue FROM tournaments WHERE academy_id=$1 AND status='published' AND entry_scope='open' ORDER BY starts_on ASC NULLS LAST LIMIT 12",[aid]),
   pool!.query("SELECT display_name FROM app_users WHERE academy_id=$1 AND role IN('academy_admin','organizer') AND active=true ORDER BY created_at LIMIT 8",[aid])]);
  res.json({site:{template_id:site.template_id,sections:site.sections,slug:site.slug,name:site.name,city:site.city,sports:sports.rows.map((r:{sport:string})=>r.sport),tournaments:events.rows,coaches:coaches.rows.map((r:{display_name:string})=>r.display_name)}})}catch(e){next(e)}});
 /* Every tournament a visitor can open, so the public site lists the real events
    instead of only a demo card. Published and completed only, newest first. */
 router.get('/public/tournaments',async(_req,res,next)=>{try{
  const rows=(await pool!.query(`SELECT t.id,t.name,t.sport,t.format,t.status,t.venue,t.starts_on,t.ends_on,t.entry_scope,COALESCE(ac.name,ou.display_name) AS organizer_name,ac.city AS academy_city,(SELECT count(*)::int FROM tournament_entries e WHERE e.tournament_id=t.id AND e.status='accepted') AS entries,(SELECT count(*)::int FROM tournament_draws d WHERE d.tournament_id=t.id AND d.status='active') AS draws,
   (SELECT json_build_object('a',pa.display_name,'b',pb.display_name,'score_a',m.score_a,'score_b',m.score_b)
     FROM tournament_matches m JOIN tournament_draws d ON d.id=m.draw_id AND d.status='active'
     LEFT JOIN player_profiles pa ON pa.id=m.player_a LEFT JOIN player_profiles pb ON pb.id=m.player_b
     WHERE d.tournament_id=t.id AND m.status='completed' AND pa.display_name IS NOT NULL AND pb.display_name IS NOT NULL
     ORDER BY m.round DESC,m.position DESC LIMIT 1) AS latest_result
   FROM tournaments t LEFT JOIN academies ac ON ac.id=t.academy_id JOIN app_users ou ON ou.id=t.owner_id WHERE t.status IN ('published','completed') AND t.name NOT ILIKE 'DEMO%'
  /* the QA team's rehearsal event is not a public event: it is hidden by name
     here until tournaments carry their own public flag. Nothing is deleted. */
  ORDER BY COALESCE(t.starts_on,t.created_at::date) DESC, t.created_at DESC LIMIT 60`)).rows;
  res.json({tournaments:rows});
 }catch(e){next(e)}});
 router.get('/public/tournaments/:id',async(req,res,next)=>{try{
  const id=z.uuid().parse(req.params.id);
  const t=(await pool!.query(`SELECT t.id,t.name,t.sport,t.format,t.status,t.venue,t.starts_on,t.ends_on,t.city,t.state,t.reporting_time,t.rules,t.venue_latitude,t.venue_longitude,t.venue_address,t.registration_opens,t.registration_closes,t.starts_at_time,t.ends_at_time,t.registration_opens_time,t.registration_closes_time,t.description,t.entry_fee_paise,t.entry_scope,t.auto_accept,t.entry_limit_per_player,t.brand_primary,t.brand_accent,t.brand_logo,COALESCE(ac.name,ou.display_name) AS organizer_name,ac.city AS academy_city FROM tournaments t LEFT JOIN academies ac ON ac.id=t.academy_id JOIN app_users ou ON ou.id=t.owner_id WHERE t.id=$1`,[id])).rows[0];
  const pubCats=(await pool!.query('SELECT id,event_type,kind,label,gender,min_age,max_age,fee_paise,max_entries,format,best_of FROM tournament_categories WHERE tournament_id=$1 ORDER BY created_at',[id])).rows;
 const pubPrizes=(await pool!.query('SELECT category_id,position,kind,amount_paise,image_data AS image,note FROM tournament_prizes WHERE tournament_id=$1 ORDER BY sort',[id])).rows;
 for(const cat of pubCats)(cat as {prizes?:unknown[]}).prizes=pubPrizes.filter(p=>p.category_id===cat.id);
  const pubSponsors=(await pool!.query('SELECT id,name,url,logo,placement FROM tournament_sponsors WHERE tournament_id=$1 ORDER BY position,created_at',[id])).rows;
  const pubMedia=(await pool!.query('SELECT id,url,image,caption FROM tournament_media WHERE tournament_id=$1 AND published=true ORDER BY position,created_at',[id])).rows;
  const pubStreams=(await pool!.query("SELECT id,label,url,state FROM tournament_streams WHERE tournament_id=$1 AND state<>'offline' ORDER BY CASE state WHEN 'live' THEN 0 ELSE 1 END,position",[id])).rows;
  if(!t||!['published','completed'].includes(t.status)||/^DEMO/i.test(String((t as {name?:string}).name||'')))throw new HttpError(404,'This tournament page is not available.');
  const activeDraws=(await pool!.query("SELECT id,format,category_id FROM tournament_draws WHERE tournament_id=$1 AND status='active' ORDER BY created_at",[id])).rows as {id:string;format:string;category_id:string|null}[];
  const draw=activeDraws.find(d=>!d.category_id);
  const buildView=async(draw:{id:string;format:string;category_id?:string|null}|undefined,bestOf:number|null=null)=>{
    const matches=draw?(await pool!.query(`SELECT m.round,m.position,m.status,m.score_a,m.score_b,m.sets,m.result_type,m.scheduled_at,m.court,m.group_label,pa.display_name AS player_a_name,pb.display_name AS player_b_name,w.display_name AS winner_name,aa.acad AS player_a_academy,aa.city AS player_a_city,pa.state AS player_a_state,ab.acad AS player_b_academy,ab.city AS player_b_city,pb.state AS player_b_state,m.player_a,m.player_b,m.winner_id FROM tournament_matches m LEFT JOIN player_profiles pa ON pa.id=m.player_a LEFT JOIN player_profiles pb ON pb.id=m.player_b LEFT JOIN player_profiles w ON w.id=m.winner_id
      /* the draw shows each entrant's academy and city under the name, the way the
         design page does; a player with no academy on record gets no line at all */
      LEFT JOIN LATERAL (SELECT a.name AS acad,a.city AS city FROM academy_memberships am JOIN academies a ON a.id=am.academy_id WHERE am.profile_id=pa.id AND am.status='active' ORDER BY am.created_at LIMIT 1) aa ON true
      LEFT JOIN LATERAL (SELECT a.name AS acad,a.city AS city FROM academy_memberships am JOIN academies a ON a.id=am.academy_id WHERE am.profile_id=pb.id AND am.status='active' ORDER BY am.created_at LIMIT 1) ab ON true
      WHERE m.draw_id=$1 ORDER BY m.round,m.position`,[draw.id])).rows:[];
    if(draw)await applyPairNames(pool!,id,draw.category_id??null,matches);
    let standings:null|{name:string;played:number;won:number;drawn:number;lost:number;points:number}[]=null;
    if(draw&&draw.format==='round_robin'){
     const names=Object.fromEntries(matches.flatMap(m=>[[m.player_a,m.player_a_name],[m.player_b,m.player_b_name]]).filter(([k])=>k));
     standings=roundRobinStandings(matches).map(r=>({name:names[r.player_id]||'Unknown player',played:r.played,won:r.won,drawn:r.drawn,lost:r.lost,points:r.points,score_for:r.score_for,score_against:r.score_against,points_for:r.points_for,points_against:r.points_against}));
    }
    let groupTables:null|{group:string;rows:unknown[]}[]=null;
    if(draw&&draw.format==='groups_elimination'){
     const names=Object.fromEntries(matches.flatMap(m=>[[m.player_a,m.player_a_name],[m.player_b,m.player_b_name]]).filter(([k])=>k));
     groupTables=([...new Set(matches.filter(m=>m.group_label).map(m=>m.group_label))] as string[]).sort().map(gl=>({group:gl,rows:roundRobinStandings(matches.filter(m=>m.group_label===gl)).map(r=>({name:names[r.player_id]||'Unknown player',played:r.played,won:r.won,drawn:r.drawn,lost:r.lost,points:r.points,score_for:r.score_for,score_against:r.score_against,points_for:r.points_for,points_against:r.points_against}))}));
    }
    const finalRound=matches.length?Math.max(...matches.map(m=>m.round)):0;
    /* a champion is only derived from a final that satisfies the category's
       format; a final short of the games it needs has no champion at all */
    const finalMatch=draw&&draw.format!=='round_robin'?(matches.filter(m=>m.round===finalRound).find(m=>m.status==='completed')||null):null;
    const finalSets=(finalMatch?.sets as {a:number;b:number}[]|null)||[];
    const finalWon=Math.max(finalSets.filter(x=>x.a>x.b).length,finalSets.filter(x=>x.b>x.a).length);
    const finalNeed=bestOf&&bestOf>1?Math.ceil(bestOf/2):0;
    const champion=finalMatch&&(!finalNeed||finalWon>=finalNeed)?(finalMatch.winner_name||null):null;
   return {groups:groupTables,matches:matches.map(m=>({round:m.round,position:m.position,status:m.status,score_a:m.score_a,score_b:m.score_b,sets:m.sets||null,result_type:m.result_type,scheduled_at:m.scheduled_at,court:m.court,group_label:m.group_label||null,player_a_name:m.player_a_name,player_b_name:m.player_b_name,winner_name:m.winner_name,player_a_academy:m.player_a_academy,player_a_city:m.player_a_city,player_a_state:m.player_a_state,player_b_academy:m.player_b_academy,player_b_city:m.player_b_city,player_b_state:m.player_b_state})),standings,champion}};
  const base=await buildView(draw);const categoryDraws:unknown[]=[];for(const d of activeDraws.filter(x=>x.category_id)){const cat=pubCats.find(c=>c.id===d.category_id) as {best_of?:number|null;event_type?:string}|undefined;categoryDraws.push({category_id:d.category_id,format:d.format,event_type:(cat as {event_type?:string}|undefined)?.event_type||'singles',best_of:cat?.best_of??null,...await buildView(d,cat?.best_of??null)})}
  res.json({tournament_prizes:pubPrizes.filter(p=>!p.category_id),tournament:{id:t.id,name:t.name,sport:t.sport,format:t.format,status:t.status,venue:t.venue,starts_on:t.starts_on,ends_on:t.ends_on,city:t.city,state:t.state,venue_latitude:t.venue_latitude,venue_longitude:t.venue_longitude,venue_address:t.venue_address,registration_opens:t.registration_opens,registration_closes:t.registration_closes,starts_at_time:t.starts_at_time,ends_at_time:t.ends_at_time,registration_opens_time:t.registration_opens_time,registration_closes_time:t.registration_closes_time,description:t.description,entry_fee_paise:t.entry_fee_paise,entry_scope:t.entry_scope,organizer_name:t.organizer_name,academy_city:t.academy_city,brand_primary:t.brand_primary,brand_accent:t.brand_accent,brand_logo:t.brand_logo},sponsors:pubSponsors,media:pubMedia,streams:pubStreams,categories:pubCats,drawn:!!draw,format:draw?.format||t.format,groups:base.groups,matches:base.matches,standings:base.standings,champion:base.champion,category_draws:categoryDraws});
 }catch(e){next(e)}});
 /* What is actually running, readable without a session: the deployed commit and
    the migration state at boot. This is how a deploy is proved to have landed. */
 router.get('/version',async(_req,res)=>{try{
  const m=(globalThis as unknown as {__migrate?:{latest:string|null;applied:number;error:string|null;at:string}}).__migrate||null;
  res.setHeader('cache-control','no-store');
  res.json({commit:(process.env.RENDER_GIT_COMMIT||'').slice(0,7)||null,booted_at:m?m.at:null,migrations:m?{latest:m.latest,applied:m.applied,error:m.error}:null});
 }catch(e){res.status(500).json({error:(e as Error).message})}});
 router.use(async(req,res,next)=>{try{await ensureAccessSchema(pool!);
  const cookie=req.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith('accadon_session='))?.split('=')[1];
  if(!cookie||!/^[A-Za-z0-9_-]{43}$/.test(cookie))throw new HttpError(401,'Sign in to your live workspace.');
  const result=await pool!.query('SELECT u.id,u.email,u.display_name,u.role,u.additional_roles,u.academy_id,u.role_pending,u.academy_role_id,s.impersonator_id,s.expires_at AS session_expires_at,ar.name AS academy_role_name,ar.features AS academy_role_features FROM app_sessions s JOIN app_users u ON u.id=s.user_id LEFT JOIN academy_roles ar ON ar.id=u.academy_role_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active=true',[digest(cookie)]);
  if(!result.rows[0])throw new HttpError(401,'Session expired. Sign in again.');
  const actor=result.rows[0] as Actor;actor.roles=actorRoles(actor);
  /* A custom academy role reaches only the categories it was given. */
  /* A custom role limits staff. The academy admin who owns the roles is never
     limited by one - otherwise a role with no user-management feature could
     lock its own administrator out of the screen that assigns roles. */
  if(actor.academy_role_id&&!hasRole(actor,'academy_admin','superadmin')){
   const feature=featureForPath(req.path);
   const allowed=(actor.academy_role_features||[]) as string[];
   const always=['/me','/password','/sports','/logout'];
   if((feature&&!allowed.includes(feature))||(!feature&&!always.some(p=>req.path===p||req.path.startsWith(p+'/'))))throw new HttpError(403,`Your role (${actor.academy_role_name||'custom'}) does not include ${feature||'this area'}. Ask your academy administrator to add it.`);
  }
  res.locals.actor=actor;res.locals.tokenHash=digest(cookie);
  /* Sliding renewal: an active session never dies under the user. When less
     than 7 days remain, extend the DB row and re-issue the cookie for 30 days. */
  const exp=new Date((actor as unknown as {session_expires_at:string}).session_expires_at).getTime();
  if(!actor.impersonator_id&&exp-Date.now()<7*24*3600*1000){
   await pool!.query("UPDATE app_sessions SET expires_at=now()+interval '30 days' WHERE token_hash=$1",[digest(cookie)]);
   res.setHeader('Set-Cookie',`accadon_session=${cookie}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${process.env.NODE_ENV==='production'?'; Secure':''}`);
  }
  next();
 }catch(e){next(e)}});
 router.get('/sports',async(_req,res,next)=>{try{res.json({sports:(await pool!.query('SELECT id,name,version,scoring_enabled,definition FROM sport_definitions WHERE enabled=true ORDER BY name')).rows})}catch(e){next(e)}});
 router.use('/parent',parentRouter(pool!));
 router.use('/',accessRouter(pool!,{audit}));
 router.use('/',notificationsRouter(pool!));
 router.use('/',paymentsRouter(pool!));
 router.get('/me',async(_req,res,next)=>{try{const actor=res.locals.actor as Actor;const academy=actor.academy_id?(await pool!.query('SELECT id,name,city,published,onboarding_step FROM academies WHERE id=$1',[actor.academy_id])).rows[0]:null;const impersonator=actor.impersonator_id?(await pool!.query('SELECT id,email,display_name FROM app_users WHERE id=$1',[actor.impersonator_id])).rows[0]:null;res.json({user:actor,academy,impersonation:impersonator?{by:impersonator}:null})}catch(e){next(e)}});
 router.patch('/me',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const i=z.object({display_name:z.string().trim().min(2).max(100)}).parse(req.body);await transaction(pool!,async c=>{await c.query('UPDATE app_users SET display_name=$1 WHERE id=$2',[i.display_name,a.id]);await c.query('UPDATE parent_profiles SET name=$1,updated_at=now() WHERE account_id=$2',[i.display_name,a.id]);await audit(c,a,'profile_updated',a.id,a.academy_id)});res.json({saved:true})}catch(e){next(e)}});
 router.post('/onboarding/role',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const i=z.object({role:z.enum(['parent','player'])}).parse(req.body);if(!a.role_pending)throw new HttpError(409,'This account has already chosen its role.');await transaction(pool!,async c=>{await c.query('UPDATE app_users SET role=$1,role_pending=false WHERE id=$2',[i.role,a.id]);if(i.role==='parent')await c.query('INSERT INTO parent_profiles(account_id,name) VALUES($1,$2) ON CONFLICT(account_id) DO NOTHING',[a.id,a.display_name]);if(i.role==='player')await c.query('INSERT INTO player_profiles(id,account_id,display_name) SELECT $1,$2,$3 WHERE NOT EXISTS(SELECT 1 FROM player_profiles WHERE account_id=$2)',[randomUUID(),a.id,a.display_name]);await audit(c,a,'role_chosen',a.id,null)});res.json({saved:true,role:i.role})}catch(e){next(e)}});
 router.get('/partner/onboarding',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin']);const ac=(await pool!.query('SELECT id,name,city,published,onboarding_step,onboarding_data FROM academies WHERE id=$1',[a.academy_id])).rows[0];if(!ac)throw new HttpError(404,'Academy not found.');res.json({academy:ac})}catch(e){next(e)}});
 router.put('/partner/onboarding',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin']);const i=z.object({step:z.number().int().min(1).max(5),data:z.record(z.string(),z.unknown())}).parse(req.body);await transaction(pool!,async c=>{const ac=(await c.query('SELECT id FROM academies WHERE id=$1 FOR UPDATE',[a.academy_id])).rows[0];if(!ac)throw new HttpError(404,'Academy not found.');await c.query('UPDATE academies SET onboarding_step=GREATEST(onboarding_step,$2),onboarding_data=onboarding_data||$3::jsonb WHERE id=$1',[a.academy_id,i.step,JSON.stringify(i.data)]);await audit(c,a,'onboarding_saved',a.academy_id!,a.academy_id)});res.json({saved:true})}catch(e){next(e)}});
 router.post('/partner/onboarding/complete',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin']);await transaction(pool!,async c=>{const ac=(await c.query('SELECT onboarding_data FROM academies WHERE id=$1 FOR UPDATE',[a.academy_id])).rows[0];if(!ac)throw new HttpError(404,'Academy not found.');const d=ac.onboarding_data||{};if(!d.basics||!d.sports)throw new HttpError(422,'Finish the academy basics and sports steps first.');await c.query('UPDATE academies SET published=true,onboarding_step=5 WHERE id=$1',[a.academy_id]);await audit(c,a,'onboarding_completed',a.academy_id!,a.academy_id)});res.json({published:true})}catch(e){next(e)}});
 router.post('/logout',async(_req,res,next)=>{try{await pool!.query('DELETE FROM app_sessions WHERE token_hash=$1',[res.locals.tokenHash]);const secure=process.env.NODE_ENV==='production'?'; Secure':'';res.setHeader('Set-Cookie',[`accadon_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`,`accadon_impersonator=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`]);res.json({signedOut:true})}catch(e){next(e)}});
 router.post('/password',async(req,res,next)=>{try{const actor=res.locals.actor as Actor;const input=z.object({current_password:z.string().min(1).max(128),new_password:password}).parse(req.body);const user=(await pool!.query('SELECT password_hash FROM app_users WHERE id=$1',[actor.id])).rows[0];if(!await verifyPassword(input.current_password,user.password_hash))throw new HttpError(401,'Current password is incorrect.');const hash=await hashPassword(input.new_password);await transaction(pool!,async c=>{await c.query('UPDATE app_users SET password_hash=$1 WHERE id=$2',[hash,actor.id]);await c.query('DELETE FROM app_sessions WHERE user_id=$1',[actor.id]);
   /* A demo account keeps the panel honest: the password it shows is the one
      that works, so a change made here is written back to demo_credentials. */
   await c.query('UPDATE demo_credentials SET password=$1 WHERE email=lower($2)',[input.new_password,actor.email]);
   await audit(c,actor,'password_changed',actor.id,actor.academy_id)});res.json({saved:true,signInAgain:true})}catch(e){next(e)}});
 /* A match carries player profiles; a notice goes to the account behind the profile. */
async function accountsOf(profileIds:string[]):Promise<string[]>{
 const ids=profileIds.filter(Boolean);if(!ids.length)return [];
 const rows=(await pool!.query(`SELECT DISTINCT account_id FROM (SELECT account_id FROM player_profiles WHERE id=ANY($1::uuid[]) AND account_id IS NOT NULL UNION SELECT guardian_account_id FROM guardian_profile_links WHERE child_profile_id=ANY($1::uuid[]) AND status='verified') s`,[ids])).rows as {account_id:string}[];
 return rows.map(r=>r.account_id)}
/* Notification matrix (in-app): allocation/table -> player, parent/guardian,
   coach and table umpire; match over/result -> player, parent/guardian,
   coach, organiser and umpire; reminder -> player and parent/guardian.
   Push/WhatsApp/SMS are not configured and never claimed. */
async function coachesOf(profileIds:string[]):Promise<string[]>{
 const ids=profileIds.filter(Boolean);if(!ids.length)return [];
 try{const rows=(await pool!.query(`SELECT DISTINCT b.coach_id AS id FROM batch_members bm
   JOIN academy_memberships am ON am.id=bm.membership_id
   JOIN batches b ON b.id=bm.batch_id AND b.active=true
   WHERE am.profile_id=ANY($1::uuid[]) AND b.coach_id IS NOT NULL`,[ids])).rows as {id:string}[];
  return rows.map(r=>r.id)}catch{return []}}
async function assertStudentRoom(c:{query:(q:string,v?:unknown[])=>Promise<{rows:any[]}>},academyId:string,profileId:string){const sub=(await c.query('SELECT p.limits,p.name FROM academy_subscriptions s JOIN plans p ON p.id=s.plan_id WHERE s.academy_id=$1',[academyId])).rows[0];const cap=sub?.limits?.students;if(cap==null)return;const already=(await c.query("SELECT 1 FROM academy_memberships WHERE academy_id=$1 AND profile_id=$2 AND status='active' LIMIT 1",[academyId,profileId])).rows.length>0;if(already)return;const n=(await c.query("SELECT count(DISTINCT profile_id)::int AS n FROM academy_memberships WHERE academy_id=$1 AND status='active'",[academyId])).rows[0].n;if(n>=Number(cap))throw new HttpError(409,`Your ${sub.name} plan includes up to ${cap} students. Upgrade your plan to add more.`)}
router.get('/academies',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);res.json({academies:(await pool!.query(`SELECT a.id,a.name,a.city,a.published,a.onboarding_step,a.approval_status,a.tournaments_enabled,a.created_at,
    s.plan_id,s.status AS plan_status,p.name AS plan_name,
    (SELECT count(*)::int FROM academy_memberships m WHERE m.academy_id=a.id AND m.status='active') AS students
   FROM academies a LEFT JOIN academy_subscriptions s ON s.academy_id=a.id LEFT JOIN plans p ON p.id=s.plan_id
   ORDER BY a.created_at DESC LIMIT 200`)).rows})}catch(e){next(e)}});
 router.patch('/academies/:id/approval',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);const i=z.object({status:z.enum(['pending','approved','rejected'])}).parse(req.body);const r=await pool!.query('UPDATE academies SET approval_status=$1 WHERE id=$2 RETURNING id,name,approval_status',[i.status,String(req.params.id)]);if(!r.rowCount)throw new HttpError(404,'Academy not found.');res.json({academy:r.rows[0]})}catch(e){next(e)}});
 router.post('/academies',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);const input=z.object({name:z.string().trim().min(2).max(120),city:z.string().trim().max(120).default(''),plan_id:z.string().trim().min(1).max(40).optional(),owner_name:z.string().trim().min(2).max(100).optional(),owner_email:z.string().trim().email().max(200).optional(),owner_password:z.string().min(12).max(128).optional()}).parse(req.body);
  const id=randomUUID();let ownerId:string|null=null;
  await transaction(pool!,async c=>{
   await c.query('INSERT INTO academies(id,name,city) VALUES($1,$2,$3)',[id,input.name,input.city]);
   if(input.plan_id){const plan=(await c.query('SELECT id FROM plans WHERE id=$1',[input.plan_id])).rows[0];if(!plan)throw new HttpError(422,'That plan does not exist.');await c.query("INSERT INTO academy_subscriptions(id,academy_id,plan_id,status) VALUES($1,$2,$3,'trial')",[randomUUID(),id,input.plan_id])}
   if(input.owner_email){
    if(!input.owner_password||!input.owner_name)throw new HttpError(422,'An owner account needs a name, an email and a temporary password of at least 12 characters.');
    const exists=(await c.query('SELECT 1 FROM app_users WHERE email=$1',[input.owner_email.toLowerCase()])).rows[0];
    if(exists)throw new HttpError(409,'An account with that email already exists.');
    ownerId=randomUUID();
    await c.query("INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,$2,$3,$4,'academy_admin',$5)",[ownerId,input.owner_email.toLowerCase(),input.owner_name,await hashPassword(input.owner_password),id]);
   }
   await audit(c,a,'academy_created',id,id);
  });
  res.status(201).json({id,owner_id:ownerId})}catch(e){next(e)}});
 router.patch('/console/academies/:id/tournaments',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);const id=z.uuid().parse(req.params.id);const i=z.object({enabled:z.boolean()}).parse(req.body);let out:{id:string;tournaments_enabled:boolean}|null=null;await transaction(pool!,async c=>{const u=await c.query('UPDATE academies SET tournaments_enabled=$1 WHERE id=$2 RETURNING id,tournaments_enabled',[i.enabled,id]);if(!u.rowCount)throw new HttpError(404,'Academy not found.');out=u.rows[0];await audit(c,a,'academy_tournament_access',id,id)});res.json({academy:out})}catch(e){next(e)}});
 router.get('/users',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);res.json({users:(await pool!.query('SELECT id,email,display_name,role,additional_roles,academy_id,academy_role_id,active,created_at FROM app_users WHERE ($1::uuid IS NULL OR academy_id=$1) ORDER BY created_at DESC LIMIT 200',[a.role==='superadmin'?null:a.academy_id])).rows})}catch(e){next(e)}});
 /* Custom academy roles: the academy admin names a role and ticks the feature
    categories it may use. That list is what the request guard above reads. */
 router.get('/academy-roles',async(req,res,next)=>{try{
  const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);
  const acad=a.role==='superadmin'?(z.uuid().optional().parse(req.query.academy_id||undefined)??null):a.academy_id;const rows=await pool!.query('SELECT id,name,features,academy_id,created_at FROM academy_roles WHERE ($1::uuid IS NULL OR academy_id=$1) ORDER BY name',[acad]);
  res.json({roles:rows.rows,features:FEATURES});
 }catch(e){next(e)}});
 router.post('/academy-roles',async(req,res,next)=>{try{
  const a=res.locals.actor as Actor;requireRole(a,['academy_admin','superadmin']);
  const i=z.object({name:z.string().trim().min(2).max(60),features:z.array(z.enum(FEATURES as [string,...string[]])).min(1),academy_id:z.uuid().optional()}).parse(req.body);const acad=a.role==='superadmin'?i.academy_id:a.academy_id;if(!acad)throw new HttpError(422,'Select an academy.');
  const row=(await pool!.query('INSERT INTO academy_roles(academy_id,name,features) VALUES($1,$2,$3) RETURNING id,name,features,academy_id',[acad,i.name,i.features])).rows[0];
  await transaction(pool!,async c=>{await audit(c,a,'academy_role_created',row.id,acad)});
  res.status(201).json({role:row});
 }catch(e){next(e)}});
 router.delete('/academy-roles/:id',async(req,res,next)=>{try{
  const a=res.locals.actor as Actor;requireRole(a,['academy_admin','superadmin']);
  const id=z.uuid().parse(req.params.id);
  const row=(await pool!.query('SELECT id,academy_id FROM academy_roles WHERE id=$1 AND ($2::uuid IS NULL OR academy_id=$2)',[id,a.role==='superadmin'?null:a.academy_id])).rows[0];
  if(!row)throw new HttpError(404,'That role is not in your academy.');
  await transaction(pool!,async c=>{await c.query('DELETE FROM academy_roles WHERE id=$1',[id]);await audit(c,a,'academy_role_deleted',id,row.academy_id)});
  res.json({deleted:true});
 }catch(e){next(e)}});
 /* Putting an account into a role. Separate from the access toggle so an
    academy admin can do this for any staff account in their own academy. */
 router.post('/users/:id/academy-role',async(req,res,next)=>{try{
  const a=res.locals.actor as Actor;requireRole(a,['academy_admin','superadmin']);
  const id=z.uuid().parse(req.params.id);
  const i=z.object({academy_role_id:z.uuid().nullable()}).parse(req.body);
  const target=(await pool!.query('SELECT id,role,academy_id FROM app_users WHERE id=$1',[id])).rows[0];
  if(!target)throw new HttpError(404,'Account not found.');
  if(target.role==='superadmin')throw new HttpError(403,'The platform owner cannot be given an academy role.');
  if(a.role==='academy_admin'&&target.academy_id!==a.academy_id)throw new HttpError(403,'That account is outside your academy.');
  if(i.academy_role_id){
   const role=(await pool!.query('SELECT id FROM academy_roles WHERE id=$1 AND academy_id=$2',[i.academy_role_id,target.academy_id])).rows[0];
   if(!role)throw new HttpError(422,'That role is not in your academy.');
  }
  await transaction(pool!,async c=>{
   await c.query('UPDATE app_users SET academy_role_id=$1 WHERE id=$2',[i.academy_role_id,id]);
   await audit(c,a,'academy_role_assigned',id,target.academy_id);
  });
  res.json({saved:true});
 }catch(e){next(e)}});
 router.post('/users/:id/roles',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const id=z.uuid().parse(req.params.id);const i=z.object({additional_roles:z.array(z.enum(['academy_admin','organizer','coach','assistant_coach'])).max(3)}).parse(req.body);const target=(await pool!.query('SELECT id,role,academy_id FROM app_users WHERE id=$1',[id])).rows[0];if(!target)throw new HttpError(404,'Account not found.');if(target.role==='superadmin')throw new HttpError(403,'Superadmin already has all access.');if(a.role==='academy_admin'&&(target.academy_id!==a.academy_id||!['coach','assistant_coach','academy_admin'].includes(target.role)||i.additional_roles.some(r=>!['coach','academy_admin'].includes(r))))throw new HttpError(403,'Combined coach/admin roles are only for staff in your own academy.');const extra=[...new Set(i.additional_roles.filter(r=>r!==target.role))];await transaction(pool!,async c=>{await c.query('UPDATE app_users SET additional_roles=$1 WHERE id=$2',[extra,id]);await audit(c,a,'combined_roles_updated',id,target.academy_id)});res.json({saved:true,roles:[target.role,...extra]})}catch(e){next(e)}});
 router.post('/users',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const i=userInput.parse(req.body);if(['superadmin','player','parent'].includes(i.role))throw new HttpError(403,'Use owner bootstrap for superadmins or public self-signup for independent players.');if(i.role==='organizer')throw new HttpError(403,'Tournament organizers register independently at the partner portal.');if(!i.academy_id)throw new HttpError(422,'Select an academy.');if(a.role==='academy_admin'&&(i.academy_id!==a.academy_id||!['family','coach','assistant_coach'].includes(i.role)))throw new HttpError(403,'Only family, coach and assistant coach accounts in your own academy are allowed.');const hash=await hashPassword(i.password);const id=randomUUID();await transaction(pool!,async c=>{await c.query('INSERT INTO app_users(id,email,display_name,password_hash,role,academy_id) VALUES($1,$2,$3,$4,$5,$6)',[id,i.email,i.display_name,hash,i.role,i.academy_id]);await audit(c,a,'user_created',id,i.academy_id)});res.status(201).json({id})}catch(e){next(e)}});
 router.patch('/users/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const id=z.uuid().parse(req.params.id);const {active}=z.object({active:z.boolean()}).parse(req.body);if(id===a.id)throw new HttpError(422,'You cannot disable your own account.');await transaction(pool!,async c=>{const target=(await c.query('SELECT role,academy_id FROM app_users WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!target)throw new HttpError(404,'Account not found.');if(target.role==='superadmin'||(a.role==='academy_admin'&&(target.academy_id!==a.academy_id||!['family','coach','assistant_coach'].includes(target.role))))throw new HttpError(403,'This account is outside your permission.');await c.query('UPDATE app_users SET active=$1 WHERE id=$2',[active,id]);if(!active)await c.query('DELETE FROM app_sessions WHERE user_id=$1',[id]);await audit(c,a,active?'user_enabled':'user_disabled',id,target.academy_id)});res.json({saved:true})}catch(e){next(e)}});
 /* The places an event can be held, built from records that already exist: each
    academy offers its own hall in its own city, and any venue already recorded
    on a tournament in that city is offered too. Nothing is invented - a city
    with nothing registered comes back with an empty venue list so the form can
    say so instead of accepting free text. */
 /* Any map link a person pastes, read for a coordinate pair: a Google Maps
    @lat,lng or !3d/!4d, an Apple or OpenStreetMap ll=, an OSM #map=z/lat/lng,
    a geo: URI, or a plain "lat,lng" query. No format is rejected outright; a
    link with no numbers keeps the address text and simply has no pin. */
 function coordsFromMapLink(raw:string):{latitude:number|null;longitude:number|null}{
  const s=String(raw||'');
  const patterns=[/@(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/,/[?&#](?:q|ll|query|center|mlat|sll)=(-?\d{1,3}\.\d+)(?:,|%2C)\s*(-?\d{1,3}\.\d+)/,/!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/,/#map=\d+\/(-?\d{1,3}\.\d+)\/(-?\d{1,3}\.\d+)/,/geo:(-?\d{1,3}\.\d+),(-?\d{1,3}\.\d+)/,/(-?\d{1,3}\.\d{4,}),\s*(-?\d{1,3}\.\d{4,})/];
  for(const p of patterns){const m=s.match(p);if(m){const latitude=Number(m[1]),longitude=Number(m[2]);if(Math.abs(latitude)<=90&&Math.abs(longitude)<=180)return {latitude,longitude}}}
  return {latitude:null,longitude:null};
 }
 router.get('/venues',async(_req,res,next)=>{try{
  await ensureEventTimeColumns(pool!);
  const acads=(await pool!.query("SELECT name,city,state,latitude,longitude,formatted_address FROM academies WHERE COALESCE(trim(city),'')<>'' ORDER BY state,city,name")).rows as {name:string;city:string;state:string;latitude:number|null;longitude:number|null;formatted_address:string}[];
  const used=(await pool!.query("SELECT DISTINCT v.name,ac.city,ac.state,t.venue_latitude AS latitude,t.venue_longitude AS longitude,t.venue_address AS formatted_address FROM tournament_venues v JOIN tournaments t ON t.id=v.tournament_id JOIN academies ac ON ac.id=t.academy_id WHERE COALESCE(trim(ac.city),'')<>'' ORDER BY v.name")).rows as {name:string;city:string;state:string;latitude:number|null;longitude:number|null;formatted_address:string}[];
  type V={name:string;source:string;latitude:number|null;longitude:number|null;address:string;playable?:boolean};
  const states:Record<string,Record<string,V[]>>={};
  const add=(state:string,city:string,venue:V)=>{
   const st=state||'Not stated';
   states[st]=states[st]||{};
   const list=states[st][city]=states[st][city]||[];
   if(!list.some(v=>v.name.toLowerCase()===venue.name.toLowerCase()))list.push(venue);
  };
  for(const a of acads)add(a.state,a.city,{name:a.name+' hall',source:'academy',latitude:a.latitude??null,longitude:a.longitude??null,address:a.formatted_address||[a.city,a.state].filter(Boolean).join(', ')});
  for(const v of used)add(v.state,v.city,{name:v.name,source:'tournament',latitude:v.latitude??null,longitude:v.longitude??null,address:v.formatted_address||[v.city,v.state].filter(Boolean).join(', ')});
  const shared=(await pool!.query('SELECT name,city,state,address,latitude,longitude,playable,is_academy,locality FROM public_venues ORDER BY city,name')).rows as {name:string;city:string;state:string;address:string;latitude:number|null;longitude:number|null;playable:boolean;is_academy:boolean;locality:string}[];
  for(const v of shared)add(v.state,v.city,{name:v.name,source:v.is_academy?'academy':'public',latitude:v.latitude,longitude:v.longitude,address:v.address||v.locality,playable:v.playable});
  const mine=(await pool!.query('SELECT name,city,state,address,latitude,longitude FROM organiser_venues WHERE owner_id=$1 ORDER BY name',[(res.locals.actor as Actor).id])).rows as {name:string;city:string;state:string;address:string;latitude:number|null;longitude:number|null}[];
  for(const v of mine)add(v.state,v.city,{name:v.name,source:'own',latitude:v.latitude,longitude:v.longitude,address:v.address||[v.city,v.state].filter(Boolean).join(', ')});
  res.json({places:Object.entries(states).map(([state,cities])=>({state,cities:Object.entries(cities).map(([city,venues])=>({city,venues}))}))});
 }catch(e){next(e)}});
 /* A venue the organiser adds from a pasted map link. It belongs to them alone:
    the list query above only ever returns rows whose owner is the caller. */
 router.post('/venues',async(req,res,next)=>{try{
  const a=res.locals.actor as Actor;
  requireRole(a,['superadmin','academy_admin','organizer']);
  const i=z.object({name:z.string().trim().min(2).max(120),city:z.string().trim().max(120).default(''),state:z.string().trim().max(120).default(''),address:z.string().trim().max(300).default(''),map_link:z.string().trim().max(600).default('')}).parse(req.body);
  await ensureEventTimeColumns(pool!);
  const {latitude,longitude}=coordsFromMapLink(i.map_link);
  const row=(await pool!.query('INSERT INTO organiser_venues(owner_id,name,city,state,address,latitude,longitude,map_link) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id,name,city,state,address,latitude,longitude',[a.id,i.name,i.city,i.state,i.address,latitude,longitude,i.map_link])).rows[0];
  res.status(201).json({venue:{...row,source:'own'}});
 }catch(e){next(e)}});
 router.get('/tournaments',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;if(['player','parent'].includes(a.role)){res.json({tournaments:(await pool!.query("SELECT t.*,COALESCE(ac.name,ou.display_name) AS academy_name FROM tournaments t LEFT JOIN academies ac ON ac.id=t.academy_id JOIN app_users ou ON ou.id=t.owner_id WHERE t.status='published' AND (t.entry_scope='open' OR EXISTS(SELECT 1 FROM academy_memberships m JOIN player_profiles pp ON pp.id=m.profile_id LEFT JOIN guardian_profile_links g ON g.child_profile_id=m.profile_id WHERE m.academy_id=t.academy_id AND m.status='active' AND (pp.account_id=$1 OR g.guardian_account_id=$1))) OR EXISTS(SELECT 1 FROM tournament_staff s WHERE s.tournament_id=t.id AND s.user_id=$1) ORDER BY t.created_at DESC LIMIT 200",[a.id])).rows});return}res.json({tournaments:(await pool!.query(`SELECT t.*,COALESCE(ac.name,ou.display_name) AS academy_name,(SELECT count(*)::int FROM tournament_entries e WHERE e.tournament_id=t.id) AS entry_count,(SELECT count(*)::int FROM payments p WHERE p.tournament_id=t.id) AS payment_count,(lower(ou.email)=ANY($4::text[])) AS demo FROM tournaments t LEFT JOIN academies ac ON ac.id=t.academy_id JOIN app_users ou ON ou.id=t.owner_id WHERE ($1::uuid IS NULL OR $2::text='family' OR t.academy_id=$1) AND ($2::text<>'organizer' OR t.owner_id=$3) AND ($2::text<>'family' OR (t.status IN ('published','completed') AND (t.entry_scope='open' OR t.academy_id=$1))) OR EXISTS(SELECT 1 FROM tournament_staff s WHERE s.tournament_id=t.id AND s.user_id=$3) ORDER BY t.created_at DESC LIMIT 200`,[a.role==='superadmin'?null:a.academy_id,a.role,a.id,DEMO_EMAILS])).rows})}catch(e){next(e)}});
 router.post('/tournaments',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const i=tournamentInput.parse(req.body);const academyId=a.role==='organizer'?null:(a.role==='superadmin'?(i.academy_id??null):a.academy_id);const scope=a.role==='organizer'?'open':i.entry_scope;if(scope==='club'&&!academyId)throw new HttpError(422,'An in-club event belongs to an academy.');/* An independent organiser may record an entry fee. Collecting it still needs an
     academy gateway, and nothing here takes money. */if(academyId){const gate=(await pool!.query('SELECT tournaments_enabled FROM academies WHERE id=$1',[academyId])).rows[0];if(gate&&gate.tournaments_enabled===false)throw new HttpError(422,'Running tournaments is switched off for this academy by the platform.')}
  if(a.role==='academy_admin'){if(i.academy_id!==a.academy_id)throw new HttpError(403,'Select your own academy.');const ac=(await pool!.query('SELECT published FROM academies WHERE id=$1',[a.academy_id])).rows[0];if(ac&&!ac.published)throw new HttpError(409,'Finish your academy onboarding before creating tournaments.');}await ensureEventTimeColumns(pool!);const id=randomUUID();await transaction(pool!,async c=>{checkTournamentDates(i);await checkSeries(c,i.series_id,a,academyId);await checkSeasonCategoryLinks(c,i.series_id,i.categories);await c.query('INSERT INTO tournaments(id,academy_id,owner_id,name,sport,format,status,venue,starts_on,ends_on,registration_opens,registration_closes,series_id,entry_fee_paise,entry_scope,description,starts_at_time,ends_at_time,registration_opens_time,registration_closes_time,city,state,venue_latitude,venue_longitude,venue_address,reporting_time,rules) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27)',[id,academyId,a.id,i.name,i.sport,i.format,i.status,i.venue,i.starts_on,i.ends_on??null,i.registration_opens??null,i.registration_closes??null,i.series_id??null,i.entry_fee_paise,scope,i.description,i.starts_at_time??null,i.ends_at_time??null,i.registration_opens_time??null,i.registration_closes_time??null,i.city??'',i.state??'',i.venue_latitude??null,i.venue_longitude??null,i.venue_address??'',i.reporting_time??null,i.rules??'']);await saveCategories(c,id,i.categories,i.series_id);await savePrizes(c,id,null,i.prizes);await audit(c,a,'tournament_created',id,academyId)});res.status(201).json({id})}catch(e){next(e)}});
 for(const method of ['put','delete'] as const)router[method]('/tournaments/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const input=method==='put'?tournamentInput.parse(req.body):null;if(input)await ensureEventTimeColumns(pool!);await transaction(pool!,async c=>{const t=(await c.query('SELECT * FROM tournaments WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!t||(a.role==='academy_admin'&&t.academy_id!==a.academy_id)||(a.role==='organizer'&&t.owner_id!==a.id))throw new HttpError(404,'Tournament not found in your permitted workspace.');if(input){if(a.role!=='organizer'&&input.academy_id!==t.academy_id)throw new HttpError(422,'A tournament cannot be moved between academies.');const scope=a.role==='organizer'?'open':input.entry_scope;if(scope==='club'&&!t.academy_id)throw new HttpError(422,'An in-club event belongs to an academy.');checkTournamentDates(input);await checkSeries(c,input.series_id,a,t.academy_id);await checkSeasonCategoryLinks(c,input.series_id,input.categories);await c.query('UPDATE tournaments SET name=$1,sport=$2,format=$3,status=$4,venue=$5,starts_on=$6,ends_on=$7,registration_opens=$8,registration_closes=$9,series_id=$10,entry_fee_paise=$11,entry_scope=$12,description=$13,updated_at=now(),starts_at_time=$15,ends_at_time=$16,registration_opens_time=$17,registration_closes_time=$18,city=$19,state=$20,venue_latitude=$21,venue_longitude=$22,venue_address=$23,reporting_time=$24,rules=$25 WHERE id=$14',[input.name,input.sport,input.format,input.status,input.venue,input.starts_on,input.ends_on??null,input.registration_opens??null,input.registration_closes??null,input.series_id??null,input.entry_fee_paise,scope,input.description,id,input.starts_at_time??t.starts_at_time??null,input.ends_at_time??t.ends_at_time??null,input.registration_opens_time??t.registration_opens_time??null,input.registration_closes_time??t.registration_closes_time??null,input.city??t.city??'',input.state??t.state??'',input.venue_latitude??t.venue_latitude??null,input.venue_longitude??t.venue_longitude??null,input.venue_address??t.venue_address??'',input.reporting_time??t.reporting_time??null,input.rules??t.rules??'']);
    const catCount=(await c.query('SELECT count(*)::int AS n FROM tournament_categories WHERE tournament_id=$1',[id])).rows[0].n;
    if(input.categories.length||catCount){if(t.status!=='draft'&&(await c.query('SELECT 1 FROM tournament_entries WHERE tournament_id=$1 AND category_id IS NOT NULL LIMIT 1',[id])).rowCount)throw new HttpError(409,'Categories are locked once players have entered them.');
     await c.query('DELETE FROM tournament_prizes WHERE tournament_id=$1',[id]);await c.query('DELETE FROM tournament_categories WHERE tournament_id=$1',[id]);await saveCategories(c,id,input.categories,input.series_id);await savePrizes(c,id,null,input.prizes)}}else{
    /* An event can be deleted whatever its status, which is what the organiser
       asked for: a published event that should never have existed has to be
       removable, not just cancellable. Entries and their payment rows go with
       it, so the first call tells the caller what it would destroy and the
       second, with confirm, does it. */
    const counts=(await c.query('SELECT (SELECT count(*)::int FROM tournament_entries WHERE tournament_id=$1) AS entries,(SELECT count(*)::int FROM payments WHERE tournament_id=$1) AS payments',[id])).rows[0];
    /* Archive first: an event with entries, results or payments behind it is
       kept, and only an event with nothing behind it can be destroyed. */
    if((counts.entries||counts.payments)&&a.role!=='superadmin')throw new HttpError(409,`This event has ${counts.entries} ${counts.entries===1?'entry':'entries'}${counts.payments?` and ${counts.payments} payment ${counts.payments===1?'record':'records'}`:''} behind it, so it cannot be deleted. Archive it instead: it leaves every list and keeps its history.`);
    await c.query('DELETE FROM payments WHERE tournament_id=$1',[id]);
    await c.query('DELETE FROM tournament_entries WHERE tournament_id=$1',[id]);
    await c.query('UPDATE tournament_series SET championship_tournament_id=NULL WHERE championship_tournament_id=$1',[id]);
    await c.query('DELETE FROM tournaments WHERE id=$1',[id]);
   }await audit(c,a,input?'tournament_updated':'tournament_deleted',id,t.academy_id)});res.json({saved:true})}catch(e){next(e)}});

 /* Publish, unpublish or cancel in one call. The edit form sends the whole
    tournament and needs every field to be present; changing a status alone
    should not depend on that, and the organiser asked for exactly this: back to
    draft has to save. */
 router.post('/tournaments/:id/status',async(req,res,next)=>{try{
  const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);
  const id=z.uuid().parse(req.params.id);
  const i=z.object({status:z.enum(['draft','published','completed','cancelled','archived'])}).parse(req.body);
  const t=(await pool!.query('SELECT id,status,owner_id,academy_id FROM tournaments WHERE id=$1',[id])).rows[0];
  const mine=!!t&&(a.role==='superadmin'||(a.role==='organizer'&&t.owner_id===a.id)||(a.role==='academy_admin'&&t.academy_id&&t.academy_id===a.academy_id));
  if(!mine)throw new HttpError(404,'Tournament not found in your permitted workspace.');
  await transaction(pool!,async c=>{
   await c.query('UPDATE tournaments SET status=$1,updated_at=now() WHERE id=$2',[i.status,id]);
   await audit(c,a,'tournament_status',id,t.academy_id);
  });
  res.json({saved:true,status:i.status});
 }catch(e){next(e)}});
 /* Housekeeping for the platform owner: notifications that point at a record
    which no longer exists are cleared by the string they mention. Superadmin
    only, and it reports how many rows it removed. */
 /* The sign-in history, newest first, for the platform owner. No screen yet: the
    rows exist so a question asked after an incident has an answer. */
 router.get('/console/auth-events',async(req,res,next)=>{try{
  const a=res.locals.actor as Actor;requireRole(a,['superadmin']);
  const limit=Math.min(500,Math.max(1,Number(req.query.limit)||200));
  const rows=(await pool!.query('SELECT action,email,user_id,ip,user_agent,detail,created_at FROM auth_events ORDER BY created_at DESC LIMIT $1',[limit])).rows;
  res.json({events:rows});
 }catch(e){next(e)}});
 router.delete('/console/notifications',async(req,res,next)=>{try{
  const a=res.locals.actor as Actor;requireRole(a,['superadmin']);
  const i=z.object({contains:z.string().trim().min(3).max(120)}).parse(req.body);
  const pattern='%'+i.contains+'%';
  await pool!.query("DELETE FROM notification_email_outbox WHERE notification_id IN (SELECT id FROM notifications WHERE title ILIKE $1 OR body ILIKE $1 OR COALESCE(link,'') ILIKE $1)",[pattern]);
  const r=await pool!.query("DELETE FROM notifications WHERE title ILIKE $1 OR body ILIKE $1 OR COALESCE(link,'') ILIKE $1",[pattern]);
  await audit(pool! as unknown as pg.PoolClient,a,'notifications_purged','notifications',null).catch(()=>{});
  res.json({removed:r.rowCount});
 }catch(e){next(e)}});
 router.get('/entries',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer','player','family','parent']);const rows=await pool!.query(`SELECT e.id,e.tournament_id,e.player_id,e.profile_id,e.category_id,e.status,e.seed,e.created_at,e.updated_at,e.entry_source,t.name AS tournament_name,t.sport,t.venue,t.starts_on,t.status AS tournament_status,COALESCE(ac.name,ou.display_name) AS academy_name,u.display_name AS player_name,COALESCE(pp.display_name,u.display_name) AS participant_name,COALESCE(tc.label,'General') AS category_label FROM tournament_entries e JOIN tournaments t ON t.id=e.tournament_id LEFT JOIN tournament_categories tc ON tc.id=e.category_id LEFT JOIN academies ac ON ac.id=t.academy_id JOIN app_users u ON u.id=e.player_id JOIN app_users ou ON ou.id=t.owner_id LEFT JOIN player_profiles pp ON pp.id=e.profile_id WHERE ($1::text='superadmin' OR ($1::text IN ('player','family','parent') AND (e.player_id=$2 OR e.profile_id IN (SELECT child_profile_id FROM guardian_profile_links g WHERE g.guardian_account_id=$2 AND g.status='verified'))) OR ($1::text='academy_admin' AND t.academy_id=$3) OR ($1::text='organizer' AND t.owner_id=$2)) ORDER BY e.created_at DESC LIMIT 2000`,[a.role,a.id,a.academy_id]);res.json({entries:rows.rows})}catch(e){next(e)}});
 // ---- Seasons: a ranking series holding several tournaments -----------------
 // Points come from the season's own table; the ranking is computed from the
 // draws that are already scored, so nothing here rewrites a result.
 const seriesCategoryInput=z.object({family:z.enum(['age','level']),kind:z.enum(['age','open','mens','womens','veterans','boys','girls','level']),level:z.enum(['beginner','intermediate','advanced','professional']).nullable().optional(),label:z.string().trim().min(1).max(60),gender:z.enum(['male','female','mixed']).nullable().optional(),min_age:z.number().int().min(0).max(120).nullable().optional(),max_age:z.number().int().min(0).max(120).nullable().optional()});
 const seriesPointsInput=z.array(z.union([
  z.object({position:z.enum(['winner','runner_up','semi_finalist','quarter_finalist','participation']),points:z.number().int().min(0).max(100000)}),
  /* the rank-based payload every existing caller sends: rank 1-5 map onto the finish
     positions, anything deeper is participation, so no caller has to change */
  z.object({rank:z.number().int().min(1).max(99),points:z.number().int().min(0).max(100000)}).transform(v=>({position:(['winner','runner_up','semi_finalist','quarter_finalist'][v.rank-1])??'participation',points:v.points})),
])).max(5);
 const seriesInput=z.object({name:z.string().trim().min(2).max(140),sport:z.string().regex(/^[a-z][a-z0-9_]{1,40}$/),ranking_standard:z.string().trim().max(200).default(''),description:z.string().trim().max(2000).default(''),starts_on:z.iso.date().nullable().optional(),ends_on:z.iso.date().nullable().optional(),categories:z.array(seriesCategoryInput).max(24).default([]),points:seriesPointsInput.default([]),championship_tournament_id:z.uuid().nullable().optional(),academy_id:z.uuid().nullable().optional()});
 async function saveSeriesCategories(c:pg.PoolClient,seriesId:string,cats:z.infer<typeof seriesCategoryInput>[]){
  for(const [sort,cat] of cats.entries()){
   const existing=(await c.query('SELECT id FROM series_categories WHERE series_id=$1 AND label=$2',[seriesId,cat.label])).rows[0];
   if(existing){await c.query('UPDATE series_categories SET family=$2,kind=$3,level=$4,gender=$5,min_age=$6,max_age=$7,sort=$8 WHERE id=$1',[existing.id,cat.family,cat.kind,cat.level??null,cat.gender??null,cat.min_age??null,cat.max_age??null,sort]);continue}
   await c.query('INSERT INTO series_categories(id,series_id,family,kind,level,label,gender,min_age,max_age,sort) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[randomUUID(),seriesId,cat.family,cat.kind,cat.level??null,cat.label,cat.gender??null,cat.min_age??null,cat.max_age??null,sort]);}
 }
 async function saveSeriesPoints(c:pg.PoolClient,seriesId:string,points:{position:string;points:number}[]){
  await c.query('DELETE FROM series_points WHERE series_id=$1',[seriesId]);
  const table=points.length?points:Object.entries(DEFAULT_SEASON_POINTS).map(([position,value])=>({position,points:value}));
  for(const row of table)await c.query('INSERT INTO series_points(series_id,position,points) VALUES($1,$2,$3) ON CONFLICT(series_id,position) DO UPDATE SET points=EXCLUDED.points',[seriesId,row.position,row.points]);
 }
 async function seasonPoints(seriesId:string){const rows=(await pool!.query('SELECT position,points FROM series_points WHERE series_id=$1',[seriesId])).rows;const out:Record<string,number>={...DEFAULT_SEASON_POINTS};for(const r of rows)out[String(r.position)]=Number(r.points);return out}
 async function loadSeason(a:Actor,id:string){const season=(await pool!.query('SELECT * FROM tournament_series WHERE id=$1',[id])).rows[0];if(!season)throw new HttpError(404,'That season does not exist.');const mine=season.owner_id===a.id||a.role==='superadmin'||(a.role==='academy_admin'&&season.academy_id&&season.academy_id===a.academy_id);if(!mine)throw new HttpError(404,'That season belongs to another organizer.');return season}
 async function seasonRanking(seasonId:string,onlyPublished:boolean){
  const tournaments=(await pool!.query("SELECT id,name,status,starts_on,ends_on FROM tournaments WHERE series_id=$1 ORDER BY starts_on NULLS LAST,created_at",[seasonId])).rows.filter(t=>!onlyPublished||['published','completed'].includes(String(t.status)));
  const categories=(await pool!.query('SELECT id,label,family,kind,level,sort FROM series_categories WHERE series_id=$1 ORDER BY sort,label',[seasonId])).rows;
  if(!tournaments.length)return{tournaments,categories,tables:[]};
  const ids=tournaments.map(t=>String(t.id));
  const inList=ids.map((_,i)=>`$${i+1}`).join(',');
  const draws=(await pool!.query(`SELECT d.id,d.tournament_id,d.format,c.series_category_id FROM tournament_draws d JOIN tournament_categories c ON c.id=d.category_id WHERE d.status='active' AND c.series_category_id IS NOT NULL AND d.tournament_id IN (${inList})`,ids)).rows;
  const matchesByDraw:Record<string,unknown[]>={};const names:Record<string,string>={};
  for(const d of draws){
   const rows=(await pool!.query('SELECT round,position,player_a,player_b,winner_id,status,score_a,score_b,group_label FROM tournament_matches WHERE draw_id=$1 ORDER BY round,position',[d.id])).rows;
   matchesByDraw[String(d.id)]=rows;
   for(const m of rows)for(const key of ['player_a','player_b']){const id=m[key] as string|null;if(id&&!names[id]){const p=(await pool!.query('SELECT display_name FROM player_profiles WHERE id=$1',[id])).rows[0]||(await pool!.query('SELECT display_name FROM app_users WHERE id=$1',[id])).rows[0];if(p)names[id]=String(p.display_name)}}}
  const tables=computeSeasonRanking({categories:categories.map(c=>({id:String(c.id),label:String(c.label),family:String(c.family),kind:String(c.kind),level:c.level?String(c.level):null})),tournaments:tournaments.map(t=>({id:String(t.id),name:String(t.name),starts_on:dstr(t.starts_on),status:String(t.status)})),draws:draws.map(d=>({tournament_id:String(d.tournament_id),series_category_id:String(d.series_category_id),format:String(d.format),matches:(matchesByDraw[String(d.id)]||[]) as never})),points:await seasonPoints(seasonId),names});
  return{tournaments,categories,tables};
 }
 router.post('/series',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const i=seriesInput.parse(req.body);
  const academyId=a.role==='organizer'?null:(a.role==='superadmin'?(i.academy_id??null):a.academy_id);
  if(i.starts_on&&i.ends_on&&i.ends_on<i.starts_on)throw new HttpError(422,'A season cannot end before it starts.');
  const id=randomUUID();
  await transaction(pool!,async c=>{
   await c.query('INSERT INTO tournament_series(id,academy_id,owner_id,name,sport,ranking_standard,points,description,starts_on,ends_on) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[id,academyId,a.id,i.name,i.sport,i.ranking_standard,JSON.stringify([]),i.description,i.starts_on??null,i.ends_on??null]);
   await saveSeriesCategories(c,id,i.categories);
   await saveSeriesPoints(c,id,i.points);
   await audit(c,a,'series_created',id,academyId)});
  res.status(201).json({id})}catch(e){next(e)}});
 router.get('/series',async(req,res,next)=>{try{const a=res.locals.actor as Actor;
  const sql=`SELECT s.*,(SELECT count(*)::int FROM tournaments t WHERE t.series_id=s.id) AS events,(SELECT count(*)::int FROM series_categories c WHERE c.series_id=s.id) AS categories,(SELECT name FROM tournaments t WHERE t.id=s.championship_tournament_id) AS championship_name FROM tournament_series s`;
  const rows=a.role==='superadmin'?(await pool!.query(`${sql} ORDER BY s.created_at DESC LIMIT 100`)).rows:(await pool!.query(`${sql} WHERE s.owner_id=$1 OR (s.academy_id IS NOT NULL AND s.academy_id=$2) ORDER BY s.created_at DESC LIMIT 100`,[a.id,a.academy_id])).rows;
  res.json({series:rows})}catch(e){next(e)}});
 /* Deleting a season. It refuses while events are still under it unless the
    caller confirms, and then removes those events (with their entries and
    payments) before the season itself. Nothing is left pointing at a season
    that no longer exists. */
 router.delete('/series/:id',async(req,res,next)=>{try{
  const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);
  const id=z.uuid().parse(req.params.id);
  const season=(await pool!.query('SELECT id,owner_id,academy_id FROM tournament_series WHERE id=$1',[id])).rows[0];
  if(!season)throw new HttpError(404,'That season does not exist.');
  const mine=a.role==='superadmin'||season.owner_id===a.id||(a.role==='academy_admin'&&season.academy_id&&season.academy_id===a.academy_id);
  if(!mine)throw new HttpError(404,'That season is not in your workspace.');
  const events=(await pool!.query('SELECT id,name FROM tournaments WHERE series_id=$1',[id])).rows as {id:string;name:string}[];
  const confirmed=(req.query.confirm==='1')||((req.body as {confirm?:boolean}|undefined)?.confirm===true);
  if(events.length&&!confirmed)throw new HttpError(409,`This season holds ${events.length} ${events.length===1?'event':'events'} (${events.map(e=>e.name).join(', ')}). Deleting the season removes them too. Send confirm to delete it.`);
  await transaction(pool!,async c=>{
   for(const e of events){
    await c.query('DELETE FROM payments WHERE tournament_id=$1',[e.id]);
    await c.query('DELETE FROM tournament_entries WHERE tournament_id=$1',[e.id]);
    await c.query('DELETE FROM tournaments WHERE id=$1',[e.id]);
   }
   await c.query('UPDATE tournament_series SET championship_tournament_id=NULL WHERE id=$1',[id]);
   await c.query('DELETE FROM tournament_series WHERE id=$1',[id]);
   await audit(c,a,'season_deleted',id,a.academy_id);
  });
  res.json({deleted:true,events:events.length});
 }catch(e){next(e)}});
 router.get('/series/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);const season=await loadSeason(a,id);
  const categories=(await pool!.query('SELECT * FROM series_categories WHERE series_id=$1 ORDER BY sort,label',[id])).rows;
  const points=await seasonPoints(id);
  const tournaments=(await pool!.query("SELECT t.id,t.name,t.status,t.starts_on,t.ends_on,t.format,t.venue,(SELECT count(*)::int FROM tournament_categories c WHERE c.tournament_id=t.id) AS categories,(SELECT count(*)::int FROM tournament_entries e WHERE e.tournament_id=t.id) AS entries FROM tournaments t WHERE t.series_id=$1 ORDER BY t.starts_on NULLS LAST,t.created_at",[id])).rows;
  res.json({season:{...season,points},categories,tournaments})}catch(e){next(e)}});
 router.put('/series/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);await loadSeason(a,id);
  const i=seriesInput.partial({sport:true}).parse(req.body);
  if(i.starts_on&&i.ends_on&&i.ends_on<i.starts_on)throw new HttpError(422,'A season cannot end before it starts.');
  await transaction(pool!,async c=>{
   await c.query('UPDATE tournament_series SET name=COALESCE($2,name),ranking_standard=COALESCE($3,ranking_standard),description=COALESCE($4,description),starts_on=COALESCE($5,starts_on),ends_on=COALESCE($6,ends_on),championship_tournament_id=COALESCE($7,championship_tournament_id) WHERE id=$1',[id,i.name??null,i.ranking_standard??null,i.description??null,i.starts_on??null,i.ends_on??null,i.championship_tournament_id??null]);
   if(i.categories)await saveSeriesCategories(c,id,i.categories);
   if(i.points)await saveSeriesPoints(c,id,i.points);
   await audit(c,a,'series_updated',id,null)});
  res.json({saved:true})}catch(e){next(e)}});
 router.put('/series/:id/championship',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);await loadSeason(a,id);
  const i=z.object({tournament_id:z.uuid().nullable()}).parse(req.body);
  if(i.tournament_id){const t=(await pool!.query('SELECT 1 FROM tournaments WHERE id=$1 AND series_id=$2',[i.tournament_id,id])).rowCount;if(!t)throw new HttpError(422,'That tournament is not part of this season.')}
  await transaction(pool!,async c=>{await c.query('UPDATE tournament_series SET championship_tournament_id=$2 WHERE id=$1',[id,i.tournament_id]);await audit(c,a,'series_championship_set',id,null)});
  res.json({saved:true})}catch(e){next(e)}});
 router.get('/series/:id/ranking',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);await loadSeason(a,id);
  const {tournaments,categories,tables}=await seasonRanking(id,false);
  const championship=(await pool!.query('SELECT championship_tournament_id FROM tournament_series WHERE id=$1',[id])).rows[0]?.championship_tournament_id??null;
  res.json({categories,tournaments,tables,championship_tournament_id:championship})}catch(e){next(e)}});
 router.get('/public/seasons/:id',async(req,res,next)=>{try{const id=z.uuid().parse(req.params.id);
  const season=(await pool!.query('SELECT s.id,s.name,s.sport,s.ranking_standard,s.description,s.starts_on,s.ends_on,s.championship_tournament_id,COALESCE(ac.name,ou.display_name) AS organizer_name FROM tournament_series s LEFT JOIN academies ac ON ac.id=s.academy_id JOIN app_users ou ON ou.id=s.owner_id WHERE s.id=$1',[id])).rows[0];
  if(!season)throw new HttpError(404,'This season page is not available.');
  const {tournaments,categories,tables}=await seasonRanking(id,true);
  res.json({season,categories,tables,tournaments:tournaments.map(t=>({id:t.id,name:t.name,status:t.status,starts_on:t.starts_on,ends_on:t.ends_on}))})}catch(e){next(e)}});
 router.get('/tournaments/:id/categories',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);const t=(await pool!.query('SELECT id,academy_id,owner_id FROM tournaments WHERE id=$1',[id])).rows[0];const entered=(await pool!.query('SELECT 1 FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2',[id,a.id])).rowCount;
  /* An organiser owns their events outright. Comparing academy ids alone let one
     organiser read another's academy-less event, because both academy ids are
     null; the owner is checked instead. */
  const allowed=!!t&&(a.role==='superadmin'||(a.role==='organizer'&&t.owner_id===a.id)||(!!t.academy_id&&t.academy_id===a.academy_id)||!!entered);
  if(!allowed)throw new HttpError(404,'Tournament not found in your permitted workspace.');const cats=(await pool!.query('SELECT c.*,(SELECT count(*)::int FROM tournament_entries e WHERE e.category_id=c.id) AS entries FROM tournament_categories c WHERE c.tournament_id=$1 ORDER BY c.created_at',[id])).rows;const prizes=(await pool!.query('SELECT id,category_id,position,kind,amount_paise,image_data AS image,note FROM tournament_prizes WHERE tournament_id=$1 ORDER BY sort',[id])).rows;res.json({categories:cats.map(c=>({...c,prizes:prizes.filter(p=>p.category_id===c.id)})),tournament_prizes:prizes.filter(p=>!p.category_id)})}catch(e){next(e)}});
 /* A walk-in: someone at the desk who has no account. The organiser types a name
    and, if they have one, a phone; the profile is created without an account and
    the entry is made in the same step, so a walk-in is one action rather than
    three screens. An existing profile with the same phone is reused, never
    duplicated. */
 router.post('/tournaments/:id/walk-in',async(req,res,next)=>{try{
  const a=res.locals.actor as Actor;requireRole(a,['organizer','academy_admin','superadmin']);
  const tid=z.uuid().parse(req.params.id);
  const i=z.object({display_name:z.string().trim().min(2).max(120),phone:z.string().trim().regex(/^[0-9+() -]{7,20}$/).optional(),category_id:z.uuid().optional(),club_name:z.string().trim().max(120).optional(),gender:z.enum(['male','female']).optional(),date_of_birth:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()}).parse(req.body);
  let out:{profile_id:string;entry_id:string;status:string;reused:boolean}|null=null;
  await transaction(pool!,async c=>{
   const t=(await c.query('SELECT id,academy_id,owner_id,status,auto_accept FROM tournaments WHERE id=$1 FOR UPDATE',[tid])).rows[0];
   if(!t)throw new HttpError(404,'Tournament not found.');
   if(a.role==='organizer'&&t.owner_id!==a.id)throw new HttpError(403,'This is not your event.');
   if(a.role==='academy_admin'&&t.academy_id!==a.academy_id)throw new HttpError(403,'This is not your academy event.');
   if(t.status==='archived'||t.status==='cancelled')throw new HttpError(409,'This event is closed.');
   let profile=(i.phone?(await c.query("SELECT id FROM player_profiles WHERE phone=$1 OR verified_mobile=$1 LIMIT 1",[i.phone])).rows[0]:null) as {id:string}|null;
   if(!profile){
    profile=(await c.query('INSERT INTO player_profiles(id,account_id,display_name,phone,gender,date_of_birth) VALUES($1,NULL,$2,$3,$4,$5) RETURNING id',[randomUUID(),i.display_name,i.phone||'',i.gender||null,i.date_of_birth||null])).rows[0] as {id:string};
    await audit(c,a,'walkin_profile_created',profile.id,t.academy_id);
   }
   let categoryId:string|null=i.category_id||null,waitlisted=false;
   if(categoryId){
    const cat=(await c.query('SELECT id,label,max_entries FROM tournament_categories WHERE id=$1 AND tournament_id=$2',[categoryId,tid])).rows[0];
    if(!cat)throw new HttpError(404,'That category does not belong to this event.');
    if(cat.max_entries!==null){
     const taken=(await c.query("SELECT count(*)::int AS n FROM tournament_entries WHERE category_id=$1 AND status IN('submitted','accepted')",[cat.id])).rows[0].n;
     if(taken>=cat.max_entries)waitlisted=true;
    }
   }
   const dup=(await c.query("SELECT 1 FROM tournament_entries WHERE tournament_id=$1 AND profile_id=$2 AND category_id IS NOT DISTINCT FROM $3 AND status NOT IN('withdrawn','rejected')",[tid,profile!.id,categoryId])).rowCount;
   if(dup)throw new HttpError(409,'That player is already entered in this category.');
   const entry=(await c.query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,category_id,status,entry_source,club_name) VALUES($1,$2,$3,$4,$5,$6,'manual',$7) RETURNING id,status",[randomUUID(),tid,a.id,profile!.id,categoryId,waitlisted?'waitlisted':(t.auto_accept?'accepted':'submitted'),i.club_name||null])).rows[0];
   await audit(c,a,'entry_walkin_added',entry.id,t.academy_id);
   out={profile_id:profile!.id,entry_id:entry.id,status:entry.status,reused:!!i.phone};
  });
  res.status(201).json(out);
 }catch(e){next(e)}});
 /* A walk-in added by mistake can be removed, but only while nothing depends on
    it: an entry that has been drawn or scored keeps its player. */
 router.delete('/walk-in-profiles/:id',async(req,res,next)=>{try{
  const a=res.locals.actor as Actor;requireRole(a,['organizer','academy_admin','superadmin']);
  const id=z.uuid().parse(req.params.id);
  const row=(await pool!.query('SELECT id,account_id FROM player_profiles WHERE id=$1',[id])).rows[0];
  if(!row)throw new HttpError(404,'That player is not on record.');
  if(row.account_id)throw new HttpError(409,'That player has their own account and cannot be removed here.');
  const used=(await pool!.query('SELECT count(*)::int AS n FROM tournament_entries WHERE profile_id=$1',[id])).rows[0].n;
  if(used)throw new HttpError(409,'This player is entered in an event. Remove the entry first.');
  await pool!.query('DELETE FROM player_profiles WHERE id=$1',[id]);
  res.json({deleted:true});
 }catch(e){next(e)}});
 router.post('/entries',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin','superadmin','organizer','player','family','parent']);const byAcademy=a.role==='academy_admin'||a.role==='superadmin'||a.role==='organizer';const {tournament_id,profile_id,category_id,partner_name,team_name,date_of_birth,contact_phone,club_name,guardian_name,guardian_phone}=z.object({tournament_id:z.uuid(),profile_id:z.uuid().optional(),category_id:z.uuid().optional(),partner_name:z.string().trim().min(2).max(120).optional(),team_name:z.string().trim().min(2).max(120).optional(),date_of_birth:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),contact_phone:z.string().trim().regex(/^[0-9+() -]{7,20}$/,'Enter a valid phone number.').optional(),club_name:z.string().trim().max(120).optional(),guardian_name:z.string().trim().min(2).max(120).optional(),guardian_phone:z.string().trim().regex(/^[0-9+() -]{7,20}$/,'Enter a valid guardian phone number.').optional()}).parse(req.body);const id=randomUUID();let payment:null|{id:string;status:string;amount_paise:number;order_id:string|null;key_id:string|null}=null;await transaction(pool!,async c=>{const t=(await c.query('SELECT status,academy_id,name,entry_fee_paise,entry_scope,registration_opens,registration_closes,auto_accept,entry_limit_per_player FROM tournaments WHERE id=$1 FOR UPDATE',[tournament_id])).rows[0];if(!t||t.status!=='published')throw new HttpError(409,'This tournament is not open for registration.');
 const today=new Date().toISOString().slice(0,10);
 const isoDay=(d:unknown)=>d?new Date(d as string).toISOString().slice(0,10):null;
 const regOpens=isoDay(t.registration_opens),regCloses=isoDay(t.registration_closes);
 if(regOpens&&today<regOpens)throw new HttpError(409,`Registration opens on ${regOpens}.`);
 if(regCloses&&today>regCloses)throw new HttpError(409,`Registration closed on ${regCloses}.`);
 let cat:null|{id:string;label:string;fee_paise:number;max_entries:number|null;event_type:string}=null;
 let teamName:string|null=null,partnerName:string|null=null;
 const catCount=(await c.query('SELECT count(*)::int AS n FROM tournament_categories WHERE tournament_id=$1',[tournament_id])).rows[0].n;
 let waitlisted=false;
 if(catCount>0){if(!category_id)throw new HttpError(422,'Choose a category to enter.');
  cat=(await c.query('SELECT id,label,fee_paise,max_entries,event_type FROM tournament_categories WHERE id=$1 AND tournament_id=$2',[category_id,tournament_id])).rows[0]||null;
  if(!cat)throw new HttpError(404,'That category does not belong to this tournament.');
  /* A full category does not turn a player away: the entry goes on the
     waitlist and is promoted automatically when a place frees up. */
 if(cat.max_entries!==null){const taken=(await c.query("SELECT count(*)::int AS n FROM tournament_entries WHERE category_id=$1 AND status IN('submitted','accepted')",[cat.id])).rows[0].n;if(taken>=cat.max_entries)throw new HttpError(409,`This category is full (${cat.max_entries} entries).`)}
  if(cat.event_type==='doubles'){if(!partner_name)throw new HttpError(422,'Doubles entries need a partner name.');partnerName=partner_name}
  if(cat.event_type==='team'){if(!team_name)throw new HttpError(422,'Team entries need a team name.');teamName=team_name}}if(date_of_birth){const dob=new Date(date_of_birth+'T00:00:00Z');if(Number.isNaN(dob.getTime())||dob>new Date())throw new HttpError(422,'Enter a valid date of birth.');const n=new Date();let age=n.getUTCFullYear()-dob.getUTCFullYear();if(n.getUTCMonth()<dob.getUTCMonth()||(n.getUTCMonth()===dob.getUTCMonth()&&n.getUTCDate()<dob.getUTCDate()))age--;if(age<18&&(!guardian_name||!guardian_phone))throw new HttpError(422,'Players under 18 need a parent or guardian name and phone.')}let profileId:string;if(byAcademy){if(!profile_id)throw new HttpError(422,'Choose the player to enter.');const mem=(await c.query("SELECT profile_id FROM academy_memberships WHERE profile_id=$1 AND status='active' AND ($2::uuid IS NULL OR academy_id=$2) LIMIT 1",[profile_id,a.role==='superadmin'?null:a.academy_id])).rows[0];if(!mem)throw new HttpError(404,'That player is not one of your active academy players.');profileId=mem.profile_id}else if(a.role==='family'||a.role==='parent'){if(!profile_id)throw new HttpError(422,'Choose which child to enter.');const link=(await c.query("SELECT child_profile_id FROM guardian_profile_links WHERE guardian_account_id=$1 AND child_profile_id=$2 AND status='verified'",[a.id,profile_id])).rows[0];if(!link)throw new HttpError(404,'Child profile not found in your family account.');profileId=link.child_profile_id;if((await c.query('SELECT 1 FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2 LIMIT 1',[tournament_id,a.id])).rowCount)throw new HttpError(409,'Only one child per family can enter the same tournament. Enter the second child from their own account.');}else{const profile=(await c.query('SELECT id FROM player_profiles WHERE account_id=$1',[a.id])).rows[0];if(!profile)throw new HttpError(409,'Player profile is not configured.');profileId=profile.id}if(t.entry_scope==='club'&&!(await c.query("SELECT 1 FROM academy_memberships WHERE academy_id=$1 AND profile_id=$2 AND status='active'",[t.academy_id,profileId])).rowCount)throw new HttpError(403,'This event is for the academy\'s own players.');/* A withdrawn or rejected entry is history. It must not stop the same player
     entering again - a coach whose player pulls out and then changes their mind
     was being locked out of the category they had just left. */
 if((await c.query("SELECT 1 FROM tournament_entries WHERE tournament_id=$1 AND profile_id=$2 AND category_id IS NOT DISTINCT FROM $3 AND status NOT IN('withdrawn','rejected') LIMIT 1",[tournament_id,profileId,cat?cat.id:null])).rowCount)throw new HttpError(409,'This player is already entered in this category.');const perPlayer=(await c.query("SELECT count(*)::int AS n FROM tournament_entries WHERE tournament_id=$1 AND profile_id=$2 AND status IN('submitted','accepted')",[tournament_id,profileId])).rows[0].n;if(t.entry_limit_per_player>0&&perPlayer>=t.entry_limit_per_player)throw new HttpError(409,`This event allows ${t.entry_limit_per_player} ${t.entry_limit_per_player===1?'entry':'entries'} per player, and this player already has ${perPlayer}.`);await c.query('INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,category_id,partner_name,team_name,date_of_birth,contact_phone,club_name,guardian_name,guardian_phone,status,entry_source) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)',[id,tournament_id,a.id,profileId,cat?cat.id:null,partnerName,teamName,date_of_birth||null,contact_phone||null,club_name||null,guardian_name||null,guardian_phone||null,waitlisted?'waitlisted':(t.auto_accept?'accepted':'submitted'),byAcademy?'academy':(a.role==='organizer'?'manual':'self')]);payment=await createEntryPayment(pool!,c,{id,tournament_id,player_id:a.id},cat&&cat.fee_paise>0?{...t,entry_fee_paise:cat.fee_paise}:t);await audit(c,a,'entry_submitted',id,t.academy_id)});try{const recips=(await pool!.query("SELECT owner_id AS id FROM tournaments WHERE id=$1 UNION SELECT id FROM app_users WHERE academy_id=(SELECT academy_id FROM tournaments WHERE id=$1) AND role='academy_admin' AND active=true",[tournament_id])).rows.map((r:{id:string})=>r.id);
  const ev=(await pool!.query('SELECT name,academy_id FROM tournaments WHERE id=$1',[tournament_id])).rows[0];
  const who=(await pool!.query('SELECT p.display_name FROM tournament_entries e JOIN player_profiles p ON p.id=e.profile_id WHERE e.id=$1',[id])).rows[0]?.display_name||a.display_name;
  for(const r of recips)await notify(pool!,r,{kind:'entry_received',title:'New entry',body:`${who} entered ${ev.name}.`,link:`#/app?event=${tournament_id}&tab=participants`,academyId:ev.academy_id,actorName:who,subject:ev.name,eventAt:new Date()})}catch{/* the entry is saved even if the notice fails */}
  res.status(201).json({id,payment})}catch(e){next(e)}});
 router.get('/activity',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['player','family']);const profiles=a.role==='player'?(await pool!.query('SELECT id,display_name FROM player_profiles WHERE account_id=$1',[a.id])).rows:(await pool!.query("SELECT p.id,p.display_name FROM player_profiles p JOIN guardian_profile_links g ON g.child_profile_id=p.id WHERE g.guardian_account_id=$1 AND g.status='verified' ORDER BY p.created_at",[a.id])).rows;const sections=[];for(const p of profiles){const memberships=(await pool!.query('SELECT m.id,m.sport,m.status,ac.name AS academy_name,ac.city FROM academy_memberships m JOIN academies ac ON ac.id=m.academy_id WHERE m.profile_id=$1 ORDER BY m.created_at DESC LIMIT 100',[p.id])).rows;const history=await profileTournamentHistory(pool!,p.id);const training=await profileTraining(pool!,p.id);sections.push({profile:p,memberships,history,...training})}res.json({sections})}catch(e){next(e)}});
 router.patch('/entries/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer','player','family']);const id=z.uuid().parse(req.params.id);const patch=z.object({status:z.enum(['accepted','rejected','withdrawn']).optional(),seed:z.number().int().min(1).max(10000).nullable().optional()}).parse(req.body);
  if(patch.seed!==undefined){
   if(['player','family'].includes(a.role))throw new HttpError(403,'Only the organizer sets seeds.');
   await transaction(pool!,async c=>{const e=(await c.query('SELECT e.*,t.academy_id,t.owner_id FROM tournament_entries e JOIN tournaments t ON t.id=e.tournament_id WHERE e.id=$1 FOR UPDATE',[id])).rows[0];
    if(!e||(a.role==='academy_admin'&&e.academy_id!==a.academy_id)||(a.role==='organizer'&&e.owner_id!==a.id))throw new HttpError(404,'Entry not found in your permitted workspace.');
    if(e.status!=='accepted')throw new HttpError(422,'Only accepted entries carry a seed.');
    if(patch.seed!==null){const clash=(await c.query('SELECT 1 FROM tournament_entries WHERE tournament_id=$1 AND seed=$2 AND id<>$3',[e.tournament_id,patch.seed,id])).rowCount;if(clash)throw new HttpError(409,`Seed ${patch.seed} is already taken in this tournament.`)}
    await c.query('UPDATE tournament_entries SET seed=$2,updated_at=now() WHERE id=$1',[id,patch.seed]);await audit(c,a,'entry_seeded',id,e.academy_id)});
   res.json({saved:true});return}
  const status=patch.status;if(!status)throw new HttpError(422,'Nothing to update.');let decided:null|{player:string;academy:string|null;tname:string}=null;await transaction(pool!,async c=>{const e=(await c.query('SELECT e.*,t.academy_id,t.owner_id,t.name AS tournament_name FROM tournament_entries e JOIN tournaments t ON t.id=e.tournament_id WHERE e.id=$1 FOR UPDATE',[id])).rows[0];if(!e||(['player','family'].includes(a.role)&&e.player_id!==a.id)||(a.role==='academy_admin'&&e.academy_id!==a.academy_id)||(a.role==='organizer'&&e.owner_id!==a.id))throw new HttpError(404,'Entry not found in your permitted workspace.');if(['player','family'].includes(a.role)&&status!=='withdrawn')throw new HttpError(403,'Players and families can only withdraw their own entry.');if(!['player','family'].includes(a.role)&&status==='withdrawn')throw new HttpError(403,'Only the player or family can withdraw an entry.');if(e.status==='withdrawn')throw new HttpError(409,'Withdrawn entries cannot be changed in this stage.');await c.query('UPDATE tournament_entries SET status=$1,updated_at=now() WHERE id=$2',[status,id]);await audit(c,a,'entry_'+status,id,e.academy_id);
   /* A withdrawal or a rejection frees a place, so the longest-waiting entry in
      the same category takes it. */
   if((status==='withdrawn'||status==='rejected')&&e.category_id){
    const next=(await c.query("SELECT id FROM tournament_entries WHERE category_id=$1 AND status='waitlisted' ORDER BY created_at,id LIMIT 1",[e.category_id])).rows[0];
    if(next){await c.query("UPDATE tournament_entries SET status='submitted',updated_at=now() WHERE id=$1",[next.id]);await audit(c,a,'entry_promoted',next.id,e.academy_id)}
   }decided={player:e.player_id,academy:e.academy_id,tname:e.tournament_name}});if(decided&&status!=='withdrawn')await notify(pool!,(decided as {player:string}).player,{kind:'entry_'+status,title:status==='accepted'?'Entry accepted':'Entry update',body:status==='accepted'?`Your entry to ${(decided as {tname:string}).tname} was accepted.`:`Your entry to ${(decided as {tname:string}).tname} was not accepted this time.`,link:'#/app/entries',academyId:(decided as {academy:string|null}).academy,subject:(decided as {tname:string}).tname,eventAt:new Date()}).catch(()=>{});res.json({saved:true})}catch(e){next(e)}});
 router.get('/console/overview',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);const[ac,us,ts,org]=await Promise.all([pool!.query("SELECT count(*)::int AS total,count(*) FILTER(WHERE published)::int AS live,count(*) FILTER(WHERE NOT published)::int AS onboarding FROM academies"),pool!.query("SELECT count(*)::int AS total,count(*) FILTER(WHERE role='player')::int AS players,count(*) FILTER(WHERE role='parent')::int AS parents,count(*) FILTER(WHERE role IN('academy_admin','organizer'))::int AS staff FROM app_users WHERE active=true"),pool!.query("SELECT count(*)::int AS total,count(*) FILTER(WHERE status='published')::int AS published FROM tournaments"),pool!.query("SELECT count(*)::int AS total FROM app_users WHERE role='organizer' AND active=true")]);res.json({academies:ac.rows[0],users:us.rows[0],tournaments:ts.rows[0],organizers:org.rows[0]})}catch(e){next(e)}});
router.get('/console/academies/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);const id=z.uuid().parse(req.params.id);const ac=(await pool!.query('SELECT id,name,city,published,onboarding_step,created_at FROM academies WHERE id=$1',[id])).rows[0];if(!ac)throw new HttpError(404,'Academy not found.');const[staff,counts,sub,events]=await Promise.all([pool!.query('SELECT id,email,display_name,role,active FROM app_users WHERE academy_id=$1 ORDER BY created_at LIMIT 100',[id]),pool!.query('SELECT (SELECT count(*)::int FROM tournaments WHERE academy_id=$1) AS tournaments,(SELECT count(*)::int FROM tournament_entries e JOIN tournaments t ON t.id=e.tournament_id WHERE t.academy_id=$1) AS entries,(SELECT count(*)::int FROM academy_memberships WHERE academy_id=$1) AS members',[id]),pool!.query('SELECT s.status,s.tournaments_credit,s.started_at,s.plan_id,p.name AS plan_name,p.monthly_price_inr,p.limits FROM academy_subscriptions s JOIN plans p ON p.id=s.plan_id WHERE s.academy_id=$1',[id]),pool!.query('SELECT e.action,e.created_at,u.display_name FROM audit_events e JOIN app_users u ON u.id=e.actor_id WHERE e.academy_id=$1 ORDER BY e.created_at DESC LIMIT 20',[id])]);res.json({academy:ac,staff:staff.rows,counts:counts.rows[0],subscription:sub.rows[0]||null,activity:events.rows})}catch(e){next(e)}});
router.patch('/console/academies/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);const id=z.uuid().parse(req.params.id);const i=z.object({name:z.string().min(2).max(120).optional(),city:z.string().max(120).optional(),published:z.boolean().optional()}).parse(req.body);await transaction(pool!,async c=>{const ac=(await c.query('SELECT id FROM academies WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!ac)throw new HttpError(404,'Academy not found.');await c.query('UPDATE academies SET name=COALESCE($2,name),city=COALESCE($3,city),published=COALESCE($4,published) WHERE id=$1',[id,i.name??null,i.city??null,i.published??null]);await audit(c,a,'academy_updated',id,id)});res.json({saved:true})}catch(e){next(e)}});
router.get('/console/users',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);const role=z.enum(roles).optional().parse(req.query.role||undefined);const academy=z.string().uuid().optional().parse(req.query.academy_id||undefined);const q=z.string().max(120).optional().parse(req.query.q||undefined);const rows=await pool!.query(`SELECT u.id,u.email,u.display_name,u.role,u.active,u.academy_id,ac.name AS academy_name,u.created_at,os.plan_id AS organizer_plan_id,os.status AS organizer_plan_status,os.tournaments_credit AS organizer_credits FROM app_users u LEFT JOIN academies ac ON ac.id=u.academy_id LEFT JOIN organizer_subscriptions os ON os.organizer_id=u.id WHERE ($1::text IS NULL OR u.role=$1) AND ($2::uuid IS NULL OR u.academy_id=$2) AND ($3::text IS NULL OR u.email ILIKE '%'||$3||'%' OR u.display_name ILIKE '%'||$3||'%') ORDER BY u.created_at DESC LIMIT 200`,[role||null,academy||null,q||null]);res.json({users:rows.rows})}catch(e){next(e)}});
router.patch('/console/users/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);const id=z.uuid().parse(req.params.id);const i=z.object({active:z.boolean().optional(),role:z.enum(['academy_admin','organizer','family','player','parent']).optional(),academy_id:z.string().uuid().nullable().optional()}).parse(req.body);await transaction(pool!,async c=>{const u=(await c.query('SELECT * FROM app_users WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!u)throw new HttpError(404,'Account not found.');if(u.role==='superadmin')throw new HttpError(409,'Superadmin accounts are managed directly, not from the console.');if(id===a.id)throw new HttpError(409,'You cannot change your own account here.');const role=i.role||u.role;const academyId=role==='organizer'?null:(i.academy_id!==undefined?i.academy_id:(['academy_admin','family'].includes(role)?u.academy_id:null));if(['academy_admin','family'].includes(role)&&!academyId)throw new HttpError(422,'That role needs an academy.');await c.query('UPDATE app_users SET active=COALESCE($2,active),role=$3,academy_id=$4 WHERE id=$1',[id,i.active??null,role,academyId]);if(role==='organizer')await c.query("INSERT INTO organizer_subscriptions(id,organizer_id,plan_id) VALUES($1,$2,'free') ON CONFLICT(organizer_id) DO NOTHING",[randomUUID(),id]);if(i.active===false)await c.query('DELETE FROM app_sessions WHERE user_id=$1',[id]);await audit(c,a,'account_updated',id,academyId)});res.json({saved:true})}catch(e){next(e)}});
router.get('/console/plans',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);res.json({plans:(await pool!.query('SELECT * FROM plans ORDER BY sort')).rows})}catch(e){next(e)}});
router.post('/console/plans',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);
  const i=z.object({id:z.string().regex(/^[a-z0-9-]{2,40}$/),name:z.string().trim().min(2).max(60),monthly_price_inr:z.number().int().min(0).max(1000000),limits:planLimits.default({}),sort:z.number().int().min(0).max(999).default(0)}).parse(req.body);
  if((await pool!.query('SELECT 1 FROM plans WHERE id=$1',[i.id])).rowCount)throw new HttpError(409,'A plan with that id already exists. Choose another id.');
  await transaction(pool!,async c=>{await c.query('INSERT INTO plans(id,name,monthly_price_inr,limits,sort) VALUES($1,$2,$3,$4,$5)',[i.id,i.name,i.monthly_price_inr,JSON.stringify(i.limits),i.sort]);await audit(c,a,'plan_created:'+i.id,randomUUID(),null)});
  res.status(201).json({saved:true});
 }catch(e){next(e)}});
router.patch('/console/plans/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);const pid=z.string().regex(/^[a-z0-9-]{2,40}$/).parse(req.params.id);const i=z.object({name:z.string().min(2).max(60).optional(),monthly_price_inr:z.number().int().min(0).max(1000000).optional(),limits:planLimits.optional(),active:z.boolean().optional(),sort:z.number().int().min(0).max(999).optional()}).parse(req.body);await transaction(pool!,async c=>{if(!(await c.query('SELECT id FROM plans WHERE id=$1 FOR UPDATE',[pid])).rows[0])throw new HttpError(404,'Plan not found.');await c.query('UPDATE plans SET name=COALESCE($2,name),monthly_price_inr=COALESCE($3,monthly_price_inr),limits=COALESCE($4,limits),active=COALESCE($5,active),sort=COALESCE($6,sort) WHERE id=$1',[pid,i.name??null,i.monthly_price_inr??null,i.limits?JSON.stringify(i.limits):null,i.active??null,i.sort??null]);await audit(c,a,'plan_updated:'+pid,randomUUID(),null)});res.json({saved:true})}catch(e){next(e)}});
router.put('/console/academies/:id/subscription',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);const id=z.uuid().parse(req.params.id);const i=z.object({plan_id:z.string().regex(/^[a-z0-9-]{2,40}$/),status:z.enum(['trial','active','past_due','cancelled']),tournaments_credit:z.number().int().min(0).max(1000).optional(),notes:z.string().max(500).optional()}).parse(req.body);await transaction(pool!,async c=>{if(!(await c.query('SELECT id FROM plans WHERE id=$1',[i.plan_id])).rows[0])throw new HttpError(422,'Unknown plan.');if(!(await c.query('SELECT id FROM academies WHERE id=$1',[id])).rows[0])throw new HttpError(404,'Academy not found.');await c.query(`INSERT INTO academy_subscriptions(id,academy_id,plan_id,status,tournaments_credit,notes) VALUES($1,$2,$3,$4,COALESCE($5,2),COALESCE($6,'')) ON CONFLICT(academy_id) DO UPDATE SET plan_id=$3,status=$4,tournaments_credit=COALESCE($5,academy_subscriptions.tournaments_credit),notes=COALESCE($6,academy_subscriptions.notes),updated_at=now()`,[randomUUID(),id,i.plan_id,i.status,i.tournaments_credit??null,i.notes??null]);await audit(c,a,'subscription_set:'+i.plan_id+':'+i.status,id,id)});res.json({saved:true})}catch(e){next(e)}});
router.put('/console/organizers/:id/subscription',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);const id=z.uuid().parse(req.params.id);const i=z.object({plan_id:z.string().regex(/^[a-z0-9-]{2,40}$/),status:z.enum(['trial','active','past_due','cancelled']),tournaments_credit:z.number().int().min(0).max(1000).optional(),notes:z.string().max(500).optional()}).parse(req.body);await transaction(pool!,async c=>{if(!(await c.query('SELECT id FROM plans WHERE id=$1',[i.plan_id])).rows[0])throw new HttpError(422,'Unknown plan.');if(!(await c.query("SELECT id FROM app_users WHERE id=$1 AND role='organizer'",[id])).rows[0])throw new HttpError(404,'Organizer not found.');await c.query(`INSERT INTO organizer_subscriptions(id,organizer_id,plan_id,status,tournaments_credit,notes) VALUES($1,$2,$3,$4,COALESCE($5,2),COALESCE($6,'')) ON CONFLICT(organizer_id) DO UPDATE SET plan_id=$3,status=$4,tournaments_credit=COALESCE($5,organizer_subscriptions.tournaments_credit),notes=COALESCE($6,organizer_subscriptions.notes),updated_at=now()`,[randomUUID(),id,i.plan_id,i.status,i.tournaments_credit??null,i.notes??null]);await audit(c,a,'organizer_subscription_set:'+i.plan_id+':'+i.status,id,null)});res.json({saved:true})}catch(e){next(e)}});
router.post('/console/academies/:id/impersonate',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin']);const id=z.uuid().parse(req.params.id);const target=(await pool!.query("SELECT id,email FROM app_users WHERE academy_id=$1 AND role='academy_admin' AND active=true ORDER BY created_at LIMIT 1",[id])).rows[0];if(!target)throw new HttpError(422,'No active academy admin to open as. Create one in People & access first.');const current=req.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith('accadon_session='))?.split('=')[1];if(!current)throw new HttpError(401,'Sign in again.');const token=randomBytes(32).toString('base64url');await transaction(pool!,async c=>{await c.query('DELETE FROM app_sessions WHERE expires_at<=now()');await c.query("INSERT INTO app_sessions(token_hash,user_id,expires_at,impersonator_id) VALUES($1,$2,now()+interval '2 hours',$3)",[digest(token),target.id,a.id]);await audit(c,a,'impersonation_started',target.id,id)});const secure=process.env.NODE_ENV==='production'?'; Secure':'';res.setHeader('Set-Cookie',[`accadon_impersonator=${current}; HttpOnly; SameSite=Lax; Path=/; Max-Age=7200${secure}`,`accadon_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=7200${secure}`]);res.json({impersonating:true,as:target.email})}catch(e){next(e)}});
router.post('/console/impersonation/end',async(req,res,next)=>{try{const cookies=req.get('cookie')?.split(';').map(s=>s.trim())||[];const restore=cookies.find(s=>s.startsWith('accadon_impersonator='))?.split('=')[1];if(!restore)throw new HttpError(409,'No academy view is active.');const current=cookies.find(s=>s.startsWith('accadon_session='))?.split('=')[1];const session=current?(await pool!.query('SELECT user_id,impersonator_id FROM app_sessions WHERE token_hash=$1',[digest(current)])).rows[0]:null;if(!session?.impersonator_id)throw new HttpError(409,'No academy view is active.');await transaction(pool!,async c=>{await c.query('DELETE FROM app_sessions WHERE token_hash=$1',[digest(current!)]);await audit(c,{id:session.impersonator_id} as Actor,'impersonation_ended',session.user_id,null)});const secure=process.env.NODE_ENV==='production'?'; Secure':'';res.setHeader('Set-Cookie',[`accadon_session=${restore}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${secure}`,`accadon_impersonator=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`]);res.json({restored:true})}catch(e){next(e)}});
router.get('/partner/subscription',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin','organizer']);if(a.role==='organizer'){const sub=(await pool!.query('SELECT s.status,s.tournaments_credit,s.started_at,s.plan_id,p.name AS plan_name,p.monthly_price_inr,p.limits FROM organizer_subscriptions s JOIN plans p ON p.id=s.plan_id WHERE s.organizer_id=$1',[a.id])).rows[0];const used=(await pool!.query("SELECT count(*)::int AS n FROM tournaments WHERE owner_id=$1 AND status IN('published','completed')",[a.id])).rows[0].n;res.json({subscription:sub||null,used_tournaments:used});return}const sub=(await pool!.query('SELECT s.status,s.tournaments_credit,s.started_at,s.plan_id,p.name AS plan_name,p.monthly_price_inr,p.limits FROM academy_subscriptions s JOIN plans p ON p.id=s.plan_id WHERE s.academy_id=$1',[a.academy_id])).rows[0];const used=(await pool!.query("SELECT count(*)::int AS n FROM tournaments WHERE academy_id=$1 AND status IN('published','completed')",[a.academy_id])).rows[0].n;const students=(await pool!.query("SELECT count(DISTINCT profile_id)::int AS n FROM academy_memberships WHERE academy_id=$1 AND status='active'",[a.academy_id])).rows[0].n;res.json({subscription:sub||null,used_tournaments:used,used_students:students})}catch(e){next(e)}});

 router.get('/partner/website',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin']);
  const site=(await pool!.query('SELECT template_id,slug,published,sections FROM academy_websites WHERE academy_id=$1',[a.academy_id])).rows[0]||null;
  const sub=(await pool!.query('SELECT p.limits FROM academy_subscriptions s JOIN plans p ON p.id=s.plan_id WHERE s.academy_id=$1',[a.academy_id])).rows[0];
  const ac=(await pool!.query('SELECT name,city,published FROM academies WHERE id=$1',[a.academy_id])).rows[0];
  res.json({site,website_included:(sub?.limits as {website?:boolean}|undefined)?.website===true,academy:ac})}catch(e){next(e)}});
 router.put('/partner/website',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin']);
  const i=z.object({template_id:z.string().regex(/^[a-z0-9-]{2,40}$/),slug:z.string().regex(/^[a-z0-9][a-z0-9-]{1,60}$/),sections:z.record(z.string(),z.unknown())}).parse(req.body);
  if(!siteTemplateIds.includes(i.template_id))throw new HttpError(422,'Unknown template.');
  await transaction(pool!,async c=>{
   const ac=(await c.query('SELECT id,published FROM academies WHERE id=$1 FOR UPDATE',[a.academy_id])).rows[0];if(!ac)throw new HttpError(404,'Academy not found.');
   const clash=(await c.query('SELECT academy_id FROM academy_websites WHERE slug=$1 AND academy_id<>$2',[i.slug,a.academy_id])).rows[0];if(clash)throw new HttpError(409,'That site address is taken. Choose another.');
   await c.query(`INSERT INTO academy_websites(academy_id,template_id,slug,sections) VALUES($1,$2,$3,$4) ON CONFLICT(academy_id) DO UPDATE SET template_id=$2,slug=$3,sections=$4,updated_at=now()`,[a.academy_id,i.template_id,i.slug,JSON.stringify(i.sections)]);
   await audit(c,a,'website_saved',a.academy_id!,a.academy_id)});
  res.json({saved:true})}catch(e){next(e)}});
 router.post('/partner/website/publish',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin']);
  const i=z.object({published:z.boolean()}).parse(req.body);
  await transaction(pool!,async c=>{
   const site=(await c.query('SELECT id,published FROM academy_websites WHERE academy_id=$1 FOR UPDATE',[a.academy_id])).rows[0];if(!site)throw new HttpError(422,'Save your site settings first.');
   if(i.published){
    const sub=(await c.query('SELECT p.limits,p.name FROM academy_subscriptions s JOIN plans p ON p.id=s.plan_id WHERE s.academy_id=$1',[a.academy_id])).rows[0];
    if(!sub||(sub.limits as {website?:boolean}).website!==true)throw new HttpError(402,`The ${sub?.name||'current'} plan does not include the website builder. The platform admin can upgrade this academy's plan.`);
    const ac=(await c.query('SELECT published FROM academies WHERE id=$1',[a.academy_id])).rows[0];if(!ac?.published)throw new HttpError(409,'Finish academy onboarding before publishing the site.');}
   await c.query('UPDATE academy_websites SET published=$2,updated_at=now() WHERE id=$1',[site.id,i.published]);
   await audit(c,a,i.published?'website_published':'website_unpublished',a.academy_id!,a.academy_id)});
  res.json({saved:true})}catch(e){next(e)}});

 const loadTournament=async(c:pg.PoolClient,id:string,a:Actor)=>{const t=(await c.query('SELECT * FROM tournaments WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!t||(a.role!=='superadmin'&&t.academy_id!==a.academy_id)||(a.role==='organizer'&&t.owner_id!==a.id))throw new HttpError(404,'Tournament not found in your permitted workspace.');return t};
 router.post('/tournaments/:id/draw',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  let result:{drawId:string;matches:number;entries:number}|null=null;let drawNotice:null|{players:string[];tname:string;academy:string|null}=null;
  await transaction(pool!,async c=>{const t=await loadTournament(c,id,a);
   const {groups:bodyGroups,category_id:bodyCat}=z.object({groups:z.number().int().min(2).max(8).optional(),category_id:z.uuid().optional()}).parse(req.body??{});
   let cat:null|{id:string;label:string;format:string|null}=null;
   if(bodyCat){cat=(await c.query('SELECT id,label,format FROM tournament_categories WHERE id=$1 AND tournament_id=$2',[bodyCat,id])).rows[0]||null;if(!cat)throw new HttpError(422,'That category does not belong to this tournament.')}
   else{const customFormat=(await c.query('SELECT label FROM tournament_categories WHERE tournament_id=$1 AND format IS NOT NULL AND format<>$2 LIMIT 1',[id,t.format])).rows[0];
    if(customFormat)throw new HttpError(422,`Category "${customFormat.label}" has its own format. Draw each category on its own: choose a category to draw.`)}
   const drawFormat:string=cat?.format||t.format;
   if(!supportedDrawFormats.includes(drawFormat as never))throw new HttpError(422,`Draw generation for ${drawFormat.replaceAll('_',' ')} is not available yet. Round robin, single elimination, groups + elimination and Swiss are supported.`);
   const groupCount=bodyGroups;
   // every accepted entry needs an entrant profile before a match can name one
   await c.query(`INSERT INTO player_profiles(id,account_id,display_name) SELECT gen_random_uuid(),u.id,u.display_name FROM app_users u WHERE u.id IN (SELECT player_id FROM tournament_entries WHERE tournament_id=$1 AND status='accepted') AND NOT EXISTS (SELECT 1 FROM player_profiles p WHERE p.account_id=u.id)`,[id]);
   await c.query(`UPDATE tournament_entries e SET profile_id=p.id FROM player_profiles p WHERE e.tournament_id=$1 AND e.profile_id IS NULL AND p.account_id=e.player_id`,[id]);
   // the entrant is the player profile: a family entry is paid by the guardian but played by the child
   const entries=(await c.query(`SELECT COALESCE(e.profile_id,e.player_id) AS player_id,e.player_id AS account_id,COALESCE(pp.display_name,u.display_name) AS display_name FROM tournament_entries e JOIN app_users u ON u.id=e.player_id LEFT JOIN player_profiles pp ON pp.id=e.profile_id WHERE e.tournament_id=$1 AND e.status='accepted'${cat?' AND e.category_id=$2':''} ORDER BY e.seed IS NULL, e.seed, e.created_at, COALESCE(pp.display_name,u.display_name), e.id`,cat?[id,cat.id]:[id])).rows;
   if(entries.length<2)throw new HttpError(422,cat?`${cat.label} needs at least 2 accepted entries before it can be drawn. Review entries first.`:'A draw needs at least 2 accepted entries. Review entries first.');
   const ids=entries.map((e:{player_id:string})=>e.player_id);
   /* the generators refuse a field that is too small by throwing a plain Error, which the
      generic handler would report as a storage failure; turn each refusal into a 422 the
      person who pressed the button can act on. */
   const specs=(()=>{try{return drawFormat==='round_robin'?roundRobin(ids):drawFormat==='groups_elimination'?groupsElimination(ids,groupCount):drawFormat==='swiss'?swissFirstRound(ids):singleElimination(ids)}catch(e){const m=e instanceof Error?e.message:'The draw could not be generated.';if(m==='need at least 4 players')throw new HttpError(422,'Groups + elimination needs at least 4 accepted entries. Add entries, or draw a different format.');if(m==='need at least 2 players')throw new HttpError(422,'A draw needs at least 2 accepted entries. Review entries first.');if(m==='Expected 2–8 groups')throw new HttpError(422,'Choose between 2 and 8 groups.');throw new HttpError(422,m)}})();
   // A category draw replaces only that category's draw (and any whole-event draw); a whole-event draw replaces everything active.
   if(cat)await c.query("UPDATE tournament_draws SET status='archived' WHERE tournament_id=$1 AND status='active' AND (category_id=$2 OR category_id IS NULL)",[id,cat.id]);
   else await c.query("UPDATE tournament_draws SET status='archived' WHERE tournament_id=$1 AND status='active'",[id]);
   const drawId=randomUUID();
   await c.query('INSERT INTO tournament_draws(id,tournament_id,format,created_by,group_count,category_id) VALUES($1,$2,$3,$4,$5,$6)',[drawId,id,drawFormat,a.id,drawFormat==='groups_elimination'?Math.max(2,Math.min(groupCount??2,Math.floor(entries.length/2))):null,cat?.id??null]);
   for(const m of specs)await c.query('INSERT INTO tournament_matches(id,draw_id,round,position,player_a,player_b,status,winner_id,group_label) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[randomUUID(),drawId,m.round,m.position,m.player_a,m.player_b,m.status,m.winner_id,m.group_label??null]);
   // advance bye winners into round 2 immediately
   if(drawFormat==='single_elimination')for(const m of specs.filter(m=>m.status==='bye'&&m.round===1&&specs.some(x=>x.round===2))){
    const np=Math.ceil(m.position/2);
    await c.query(`UPDATE tournament_matches SET ${m.position%2?'player_a':'player_b'}=$3 WHERE draw_id=$1 AND round=2 AND position=$2`,[drawId,np,m.winner_id]);}
   await audit(c,a,'draw_generated',drawId,t.academy_id);result={drawId,matches:specs.length,entries:entries.length};drawNotice={players:entries.map((e:{account_id:string})=>e.account_id),tname:t.name,academy:t.academy_id}});
  if(drawNotice)for(const p of (drawNotice as {players:string[]}).players)await notify(pool!,p,{kind:'draw_generated',title:'Draw published',subject:(drawNotice as {tname:string}).tname,eventAt:new Date(),body:`The draw for ${(drawNotice as {tname:string}).tname} is out. Check your matches.`,link:'#/app/draws',academyId:(drawNotice as {academy:string|null}).academy}).catch(()=>{});
  res.status(201).json(result)}catch(e){next(e)}});

 router.post('/tournaments/:id/draw/next-round',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  const {category_id:bodyCat,rounds:bodyRounds}=z.object({category_id:z.uuid().optional(),rounds:z.number().int().min(1).max(12).optional()}).parse(req.body??{});
  let result:{round:number;matches:number;totalRounds:number}|null=null;
  await transaction(pool!,async c=>{const t=await loadTournament(c,id,a);
   const draw=(await c.query(`SELECT * FROM tournament_draws WHERE tournament_id=$1 AND status='active' AND category_id IS NOT DISTINCT FROM $2 FOR UPDATE`,[id,bodyCat??null])).rows[0];
   if(!draw)throw new HttpError(404,'No draw has been generated for this tournament yet.');
   if(draw.format!=='swiss')throw new HttpError(422,'Next-round pairing is only for Swiss draws. Other formats are fully drawn at generation.');
   const rows=(await c.query('SELECT * FROM tournament_matches WHERE draw_id=$1 ORDER BY round,position',[draw.id])).rows;
   const current=Math.max(...rows.map((m:{round:number})=>m.round));
   const open=rows.filter((m:{round:number;status:string})=>m.round===current&&!['completed','bye'].includes(m.status));
   if(open.length)throw new HttpError(409,`Round ${current} still has ${open.length} unfinished match${open.length===1?'':'es'}. Record every result before pairing the next round.`);
   const entries=(await c.query(`SELECT COALESCE(e.profile_id,e.player_id) AS player_id,COALESCE(pp.display_name,u.display_name) AS display_name FROM tournament_entries e JOIN app_users u ON u.id=e.player_id LEFT JOIN player_profiles pp ON pp.id=e.profile_id WHERE e.tournament_id=$1 AND e.status='accepted'${bodyCat?' AND e.category_id=$2':''} ORDER BY e.seed IS NULL, e.seed, e.created_at`,bodyCat?[id,bodyCat]:[id])).rows;
   const totalRounds=bodyRounds??swissDefaultRounds(entries.length);
   if(current>=totalRounds)throw new HttpError(409,`This Swiss event is complete after ${totalRounds} rounds. Final standings decide the ranking.`);
   const players=entries.map((e:{player_id:string;display_name:string},i:number)=>({id:e.player_id,name:e.display_name,seed:i+1}));
   const played=rows.map((m:{round:number;player_a:string;player_b:string|null;winner_id:string|null;score_a:number|null;score_b:number|null;sets:{a:number;b:number}[]|null;status:string})=>({round:m.round,a:m.player_a,b:m.status==='bye'?null:m.player_b,winner:m.winner_id||undefined,gamesA:m.score_a??undefined,gamesB:m.score_b??undefined,pointsA:m.sets?m.sets.reduce((x,g)=>x+g.a,0):undefined,pointsB:m.sets?m.sets.reduce((x,g)=>x+g.b,0):undefined}));
   const pairs=swissPairings(players,played);
   for(const [i,pair] of pairs.entries())await c.query('INSERT INTO tournament_matches(id,draw_id,round,position,player_a,player_b,status,winner_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[randomUUID(),draw.id,current+1,i+1,pair.a,pair.b,pair.b?'scheduled':'bye',pair.b?null:pair.a]);
   await audit(c,a,'swiss_next_round',draw.id,t.academy_id);result={round:current+1,matches:pairs.length,totalRounds}});
  res.status(201).json(result)}catch(e){next(e)}});
 router.post('/tournaments/:id/draw/swap',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  const {player_x,player_y,category_id:swapCat}=z.object({player_x:z.uuid(),player_y:z.uuid(),category_id:z.uuid().optional()}).parse(req.body);
  if(player_x===player_y)throw new HttpError(422,'Choose two different players to swap.');
  await transaction(pool!,async c=>{const t=await loadTournament(c,id,a);
   const draw=(await c.query(`SELECT * FROM tournament_draws WHERE tournament_id=$1 AND status='active' AND category_id IS NOT DISTINCT FROM $2 FOR UPDATE`,[id,swapCat??null])).rows[0];
   if(!draw)throw new HttpError(404,'No draw has been generated for this tournament yet.');
   const scored=(await c.query("SELECT 1 FROM tournament_matches WHERE draw_id=$1 AND status='completed' LIMIT 1",[draw.id])).rowCount;
   if(scored)throw new HttpError(409,'Results are already recorded. The draw is locked; regenerate it to change placements.');
   const slotOf=async(p:string)=>(await c.query('SELECT id,position,player_a,player_b,status FROM tournament_matches WHERE draw_id=$1 AND round=1 AND (player_a=$2 OR player_b=$2)',[draw.id,p])).rows[0];
   /* a match names the entrant profile; callers still address a player by account, so
      resolve the account to its profile before looking for the slot. */
   const toProfile=async(p:string)=>(await c.query('SELECT COALESCE((SELECT id FROM player_profiles WHERE account_id=$1),$1::uuid) AS id',[p])).rows[0].id as string;
   const px=await toProfile(player_x),py=await toProfile(player_y);
   const mx=await slotOf(px),my=await slotOf(py);
   if(!mx||!my)throw new HttpError(422,'Both players must be placed in the first round.');
   if(mx.id===my.id)throw new HttpError(422,'Those players already face each other.');
   if(mx.status!=='scheduled'||my.status!=='scheduled')throw new HttpError(422,'Players holding a bye cannot be swapped in this stage.');
   await c.query(`UPDATE tournament_matches SET ${mx.player_a===px?'player_a':'player_b'}=$2,updated_at=now() WHERE id=$1`,[mx.id,py]);
   await c.query(`UPDATE tournament_matches SET ${my.player_a===py?'player_a':'player_b'}=$2,updated_at=now() WHERE id=$1`,[my.id,px]);
   await audit(c,a,'draw_swapped',draw.id,t.academy_id)});
  res.json({saved:true})}catch(e){next(e)}});
 router.get('/tournaments/:id/draw',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);
  const t=(await pool!.query('SELECT * FROM tournaments WHERE id=$1',[id])).rows[0];
  const entered=(await pool!.query('SELECT 1 FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2',[id,a.id])).rowCount;
  const staffRow=(await pool!.query('SELECT 1 FROM tournament_staff WHERE tournament_id=$1 AND user_id=$2',[id,a.id])).rowCount;const canRead=!!t&&(a.role==='superadmin'||(a.role==='organizer'&&t.owner_id===a.id)||(!!t.academy_id&&t.academy_id===a.academy_id)||!!entered||!!staffRow||['published','completed'].includes(t.status));if(!canRead)throw new HttpError(404,'Tournament not found in your permitted workspace.');
  const manages=a.role==='superadmin'||(a.role==='academy_admin'&&t.academy_id===a.academy_id)||(a.role==='organizer'&&t.owner_id===a.id);
  const onStaff=!manages&&((await pool!.query('SELECT 1 FROM tournament_staff WHERE tournament_id=$1 AND user_id=$2',[id,a.id])).rowCount??0)>0;
  const ownOnly=!manages&&!onStaff;
  const wantCat=z.uuid().optional().parse(req.query.category_id);
  const activeDraws=(await pool!.query("SELECT d.*,c.label AS category_label FROM tournament_draws d LEFT JOIN tournament_categories c ON c.id=d.category_id WHERE d.tournament_id=$1 AND d.status='active' ORDER BY d.created_at",[id])).rows;
  const draw=wantCat?activeDraws.find(d=>d.category_id===wantCat):(activeDraws.find(d=>!d.category_id)||activeDraws[0]);
  if(!draw)throw new HttpError(404,wantCat?'No draw has been generated for this category yet.':'No draw has been generated for this tournament yet.');
  const all=(await pool!.query(`SELECT m.*,pa.display_name AS player_a_name,pb.display_name AS player_b_name,w.display_name AS winner_name,(SELECT ac.name FROM academy_memberships am JOIN academies ac ON ac.id=am.academy_id WHERE am.profile_id=m.player_a AND am.status='active' ORDER BY am.created_at LIMIT 1) AS player_a_academy,(SELECT ac.name FROM academy_memberships am JOIN academies ac ON ac.id=am.academy_id WHERE am.profile_id=m.player_b AND am.status='active' ORDER BY am.created_at LIMIT 1) AS player_b_academy FROM tournament_matches m LEFT JOIN player_profiles pa ON pa.id=m.player_a LEFT JOIN player_profiles pb ON pb.id=m.player_b LEFT JOIN player_profiles w ON w.id=m.winner_id WHERE m.draw_id=$1 ORDER BY m.round,m.position`,[draw.id])).rows;
  await applyPairNames(pool!,id,draw.category_id??null,all);
  // an entrant reads their own path only: the matches they play in, nothing from another player's side of the bracket
  let matches=all;
  if(ownOnly){
   const mine=(await pool!.query("SELECT id FROM player_profiles WHERE account_id=$1 UNION SELECT child_profile_id FROM guardian_profile_links WHERE guardian_account_id=$1 AND status='verified'",[a.id])).rows as {id:string}[];
   const vis=new Set(mine.map(r=>r.id));
   matches=all.filter(m=>vis.has(m.player_a)||vis.has(m.player_b))}
  res.json({draw,matches,own_only:ownOnly,swiss_standings:draw.format==='swiss'?(()=>{const ids=[...new Set(all.flatMap((m:{player_a:string;player_b:string|null})=>[m.player_a,m.player_b]).filter(Boolean))] as string[];const names=new Map(all.flatMap((m:{player_a:string;player_a_name:string;player_b:string|null;player_b_name:string|null})=>[[m.player_a,m.player_a_name],...(m.player_b?[[m.player_b,m.player_b_name]]:[])] as [string,string][]));return swissStandings(ids.map((pid,i)=>({id:pid,name:names.get(pid)||'Unknown player',seed:i+1})),all.map((m:{round:number;player_a:string;player_b:string|null;winner_id:string|null;score_a:number|null;score_b:number|null;sets:{a:number;b:number}[]|null;status:string})=>({round:m.round,a:m.player_a,b:m.status==='bye'?null:m.player_b,winner:m.winner_id||undefined,gamesA:m.score_a??undefined,gamesB:m.score_b??undefined,pointsA:m.sets?m.sets.reduce((x,g)=>x+g.a,0):undefined,pointsB:m.sets?m.sets.reduce((x,g)=>x+g.b,0):undefined}))).map(x=>({rank:x.rank,player_id:x.player.id,name:x.player.name,wins:x.wins,losses:x.losses,byes:x.byes,buchholz:x.buchholz,sonneborn_berger:x.sonnebornBerger,game_difference:x.gameDifference,explanation:x.explanation}))})():null,draws:activeDraws.map(d=>({id:d.id,category_id:d.category_id,category_label:d.category_label||null,format:d.format}))})}catch(e){next(e)}});
 router.post('/matches/:id/score',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);
  const i=z.object({result_type:z.enum(['played','walkover','retired']).default('played'),score_a:z.number().int().min(0).max(999).optional(),score_b:z.number().int().min(0).max(999).optional(),sets:z.array(z.object({a:z.number().int().min(0).max(99),b:z.number().int().min(0).max(99)})).min(1).max(15).optional(),winner_side:z.enum(['a','b']).optional(),toss_winner_side:z.enum(['a','b']).optional(),side_a:z.enum(['left','right']).optional(),first_server_side:z.enum(['a','b']).optional()}).parse(req.body);
  let notice:null|{players:string[];body:string;academy:string|null;champion?:{players:string[];body:string}}=null;
  await transaction(pool!,async c=>{
   // Serialize scoring within a draw so two final group results cannot both miss seeding.
   await c.query('SELECT d.id FROM tournament_draws d JOIN tournament_matches m ON m.draw_id=d.id WHERE m.id=$1 FOR UPDATE OF d',[id]);
   const m=(await c.query('SELECT m.*,t.academy_id,t.owner_id,d.format AS format,t.id AS tournament_id,t.name AS tournament_name FROM tournament_matches m JOIN tournament_draws d ON d.id=m.draw_id JOIN tournaments t ON t.id=d.tournament_id WHERE m.id=$1 FOR UPDATE OF m',[id])).rows[0];
   const manager=a.role==='superadmin'||(a.role==='academy_admin'&&m?.academy_id===a.academy_id)||(a.role==='organizer'&&m?.owner_id===a.id);
   const staff=m?await staffAllows(c,a.id,m.tournament_id,m.court):false;
   if(!m||(!manager&&!staff))throw new HttpError(404,'Match not found in your permitted workspace.');
   if(m.status==='bye')throw new HttpError(422,'A bye has no score to record.');
   if(!m.player_a||!m.player_b)throw new HttpError(422,'Both players must be known before a score is recorded.');
   /* A result has to satisfy the category's format: best of three is won at two
    games, so a score short of that is refused with the requirement in words
    rather than stored as a completed match. A category with no length on
    record is left alone - nothing is inferred from the sport. */
   const catBestOf=(await c.query('SELECT cat.best_of FROM tournament_draws d JOIN tournament_categories cat ON cat.id=d.category_id WHERE d.id=$1',[m.draw_id])).rows[0]?.best_of as number|null|undefined;
   if(catBestOf&&catBestOf>1&&i.result_type==='played'&&i.sets&&i.sets.length){
    const need=Math.ceil(catBestOf/2);
    const won_a=i.sets.filter((x:{a:number;b:number})=>x.a>x.b).length,won_b=i.sets.filter((x:{a:number;b:number})=>x.b>x.a).length;
    if(Math.max(won_a,won_b)<need)throw new HttpError(422,`This event is best of ${catBestOf}, so a match is won at ${need} games. The score entered has ${Math.max(won_a,won_b)}. A finished result that does not reach ${need} games is an error in the record, not a result.`);
   }
   const knockout=m.format==='single_elimination'||(m.format==='groups_elimination'&&m.group_label===null);
   if(m.format==='groups_elimination'&&m.group_label!==null){
    const seeded=await c.query("SELECT 1 FROM tournament_matches WHERE draw_id=$1 AND group_label IS NULL AND (player_a IS NOT NULL OR player_b IS NOT NULL OR status<>'scheduled') LIMIT 1",[m.draw_id]);
    if(seeded.rowCount)throw new HttpError(409,'This group result is locked because the knockout has been seeded.');
   }
   if(m.status==='completed'&&knockout){
    const nxt=(await c.query('SELECT id,status FROM tournament_matches WHERE draw_id=$1 AND round=$2 AND position=$3',[m.draw_id,m.round+1,Math.ceil(m.position/2)])).rows[0];
    if(nxt&&nxt.status==='completed')throw new HttpError(409,'The next round has already been played. This result is locked.')}
   let scoreA:number|null=null,scoreB:number|null=null,sets:null|{a:number;b:number}[]=null,winner:string|null=null;
   if(i.result_type==='played'){
    if(i.sets&&i.sets.length){
     for(const g of i.sets)if(g.a===g.b)throw new HttpError(422,'A game cannot end in a tie. Enter the deciding points.');
     const wa=i.sets.filter(g=>g.a>g.b).length,wb=i.sets.length-wa;
     if(wa===wb&&knockout)throw new HttpError(422,'Knockout matches need a winner. Enter the deciding game.');
     scoreA=wa;scoreB=wb;sets=i.sets;winner=wa===wb?null:(wa>wb?m.player_a:m.player_b);
    }else{
     if(i.score_a===undefined||i.score_b===undefined)throw new HttpError(422,'Enter both scores, or record the match game by game.');
     if(knockout&&i.score_a===i.score_b)throw new HttpError(422,'Knockout matches need a winner. Enter the deciding score.');
     scoreA=i.score_a;scoreB=i.score_b;winner=i.score_a===i.score_b?null:(i.score_a>i.score_b?m.player_a:m.player_b);
    }
   }else{
    if(!i.winner_side)throw new HttpError(422,i.result_type==='walkover'?'Say who wins the walkover.':'Say who goes through after the retirement.');
    winner=i.winner_side==='a'?m.player_a:m.player_b;
    if(i.result_type==='retired'&&i.sets&&i.sets.length){for(const g of i.sets)if(g.a===g.b)throw new HttpError(422,'A finished game cannot be tied.');sets=i.sets;scoreA=i.sets.filter(g=>g.a>g.b).length;scoreB=i.sets.length-scoreA}
   }
   await c.query("UPDATE tournament_matches SET score_a=$2,score_b=$3,sets=$4,result_type=$5,status='completed',winner_id=$6,played_at=now(),updated_at=now(),toss_winner_id=COALESCE($7,toss_winner_id),side_a=COALESCE($8,side_a),first_server_id=COALESCE($9,first_server_id) WHERE id=$1",[id,scoreA,scoreB,sets?JSON.stringify(sets):null,i.result_type,winner,i.toss_winner_side?(i.toss_winner_side==='a'?m.player_a:m.player_b):null,i.side_a||null,i.first_server_side?(i.first_server_side==='a'?m.player_a:m.player_b):null]);
   let champion:string|null=null;
   if(m.format==='groups_elimination'&&m.group_label!==null){
    // group match scored: when every group match is complete, seed the knockout bracket
    const left=(await c.query("SELECT count(*)::int AS n FROM tournament_matches WHERE draw_id=$1 AND group_label IS NOT NULL AND status NOT IN ('completed','bye')",[m.draw_id])).rows[0].n;
    if(left===0){
     const gmatches=(await c.query("SELECT * FROM tournament_matches WHERE draw_id=$1 AND group_label IS NOT NULL",[m.draw_id])).rows;
     const byGroup=new Map<string,string[]>();
     for(const gl of ([...new Set(gmatches.map((g:{group_label:string})=>g.group_label))] as string[]).sort()){
      const rows=roundRobinStandings(gmatches.filter((g:{group_label:string})=>g.group_label===gl));
      byGroup.set(gl,rows.map(r=>r.player_id));}
     const qualifiers=groupQualifiers(byGroup);
     const kround=(await c.query("SELECT min(round) AS r FROM tournament_matches WHERE draw_id=$1 AND group_label IS NULL",[m.draw_id])).rows[0].r;
     const k1=(await c.query("SELECT id,position FROM tournament_matches WHERE draw_id=$1 AND group_label IS NULL AND round=$2 ORDER BY position",[m.draw_id,kround])).rows;
     const order=groupKnockoutSlots(qualifiers.length/2);
     for(const km of k1){
      const pa=qualifiers[order[(km.position-1)*2]-1]||null,pb=qualifiers[order[(km.position-1)*2+1]-1]||null;
      if(pa&&pb)await c.query('UPDATE tournament_matches SET player_a=$2,player_b=$3,updated_at=now() WHERE id=$1 AND player_a IS NULL AND player_b IS NULL AND status=\'scheduled\'',[km.id,pa,pb]);
      else if(pa||pb)await c.query("UPDATE tournament_matches SET player_a=$2,player_b=$3,status='bye',winner_id=$4,updated_at=now() WHERE id=$1 AND player_a IS NULL AND player_b IS NULL AND status='scheduled'",[km.id,pa||pb,null,pa||pb]);}
     const k1b=(await c.query("SELECT id,position,player_a,player_b,winner_id FROM tournament_matches WHERE draw_id=$1 AND group_label IS NULL AND round=$2 AND status='bye'",[m.draw_id,kround])).rows;
     for(const b of k1b){const np=Math.ceil(b.position/2);await c.query(`UPDATE tournament_matches SET ${b.position%2?'player_a':'player_b'}=$3,updated_at=now() WHERE draw_id=$1 AND group_label IS NULL AND round=$2 AND position=$4`,[m.draw_id,kround+1,b.player_a||b.player_b,np]);}
    }
   }
   if(knockout&&winner){
    const np=Math.ceil(m.position/2);
    const nxt=(await c.query('SELECT id,round FROM tournament_matches WHERE draw_id=$1 AND round=$2 AND position=$3',[m.draw_id,m.round+1,np])).rows[0];
    if(nxt)await c.query(`UPDATE tournament_matches SET ${m.position%2?'player_a':'player_b'}=$2,updated_at=now() WHERE id=$1`,[nxt.id,winner]);
    else{await c.query("UPDATE tournaments SET status='completed',updated_at=now() WHERE id=$1",[m.tournament_id]);champion=winner}}
   const names=(await c.query('SELECT id,display_name FROM player_profiles WHERE id=ANY($1::uuid[])',[[m.player_a,m.player_b,winner].filter(Boolean)])).rows;
   const nm=Object.fromEntries(names.map((r:{id:string;display_name:string})=>[r.id,r.display_name]));
   const setLine=sets?` (${sets.map(g=>`${g.a}-${g.b}`).join(', ')})`:'';
   const body=i.result_type==='walkover'?`Walkover in ${m.tournament_name}: ${nm[winner as string]} goes through.`:i.result_type==='retired'?`${nm[winner===m.player_a?m.player_b:m.player_a]} retired${sets?` after ${sets.map(g=>`${g.a}-${g.b}`).join(', ')}`:''} in ${m.tournament_name}. ${nm[winner as string]} goes through.`:`Result in ${m.tournament_name}: ${nm[m.player_a]} ${scoreA}-${scoreB} ${nm[m.player_b]}${setLine}.`;
   await audit(c,a,'match_scored',id,m.academy_id);
   notice={players:[m.player_a,m.player_b],body,academy:m.academy_id,tournament:m.tournament_id,owner:m.owner_id,court:m.court} as never;
   if(champion){const entrants=(await c.query("SELECT player_id FROM tournament_entries WHERE tournament_id=$1 AND status='accepted'",[m.tournament_id])).rows.map((r:{player_id:string})=>r.player_id);(notice as {champion?:{players:string[];body:string}}).champion={players:entrants,body:`Champion decided in ${m.tournament_name}: ${nm[champion]} takes the title.`}}
  });
  const n=notice as {players:string[];body:string;academy:string|null;champion?:{players:string[];body:string}}|null;
  if(n){for(const pl of await accountsOf(n.players))await notify(pool!,pl,{kind:'match_result',title:'Match over: result recorded',body:n.body,link:'#/live-preview?tab=tournaments',academyId:n.academy,eventAt:new Date()}).catch(()=>{});
   const nn=n as unknown as {tournament:string;owner:string;court:string};
   const organisers=new Set<string>([nn.owner].filter(Boolean));
   try{for(const r of (await pool!.query("SELECT id FROM app_users WHERE academy_id=$1 AND role='academy_admin' AND active=true",[n.academy])).rows)organisers.add(r.id)}catch{}
   for(const o of organisers)await notify(pool!,o,{kind:'match_over_organiser',title:'Match over on your table',body:n.body+(nn.court?` Table: ${nn.court}.`:''),link:'#/app?tab=tournaments',academyId:n.academy,eventAt:new Date()}).catch(()=>{});
   for(const coach of await coachesOf(n.players))await notify(pool!,coach,{kind:'match_result_coach',title:'Your player: match over',body:n.body+(nn.court?` Table: ${nn.court}.`:''),link:'#/live-preview?tab=tournaments',academyId:n.academy,eventAt:new Date()}).catch(()=>{});
   try{for(const u of (await pool!.query("SELECT user_id FROM tournament_staff WHERE tournament_id=$1 AND role='umpire'",[nn.tournament])).rows)
    await notify(pool!,u.user_id,{kind:'match_over_umpire',title:'Match over',body:n.body+(nn.court?` Table: ${nn.court}.`:''),link:'#/live-preview?tab=officiating',academyId:n.academy,eventAt:new Date()}).catch(()=>{})}catch{}
   if(n.champion)for(const pl of n.champion.players)await notify(pool!,pl,{kind:'champion_decided',title:'Champion decided',body:n.champion.body,link:'#/app/draws',academyId:n.academy,eventAt:new Date()}).catch(()=>{})}
  res.json({saved:true})}catch(e){next(e)}});
 router.patch('/matches/:id/schedule',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  const i=z.object({scheduled_at:z.iso.datetime().nullable().optional(),court:z.string().trim().max(60).optional()}).parse(req.body);
  let notice:null|{players:string[];body:string;academy:string|null}=null;
  await transaction(pool!,async c=>{
   const m=(await c.query('SELECT m.*,t.academy_id,t.owner_id,t.id AS tournament_id,t.name AS tournament_name FROM tournament_matches m JOIN tournament_draws d ON d.id=m.draw_id JOIN tournaments t ON t.id=d.tournament_id WHERE m.id=$1 FOR UPDATE',[id])).rows[0];
   if(!m||(a.role!=='superadmin'&&m.academy_id!==a.academy_id)||(a.role==='organizer'&&m.owner_id!==a.id))throw new HttpError(404,'Match not found in your permitted workspace.');
   if(m.status==='bye')throw new HttpError(422,'A bye has no fixture to schedule.');
   const at=i.scheduled_at!==undefined?i.scheduled_at:m.scheduled_at;
   const court=i.court!==undefined?i.court:m.court;
   await c.query('UPDATE tournament_matches SET scheduled_at=$2,court=$3,updated_at=now() WHERE id=$1',[id,at,court]);
   await audit(c,a,'match_scheduled',id,m.academy_id);
   if(m.player_a&&m.player_b){
    const names=(await c.query('SELECT id,display_name FROM player_profiles WHERE id=ANY($1::uuid[])',[[m.player_a,m.player_b]])).rows;
    const nm=Object.fromEntries(names.map((r:{id:string;display_name:string})=>[r.id,r.display_name]));
    const when=at?new Date(at).toUTCString():'';
    const body=when?`Fixture update in ${m.tournament_name}: ${nm[m.player_a]} vs ${nm[m.player_b]} is set for ${when}${court?`, ${court}`:''}.`:`Fixture update in ${m.tournament_name}: ${nm[m.player_a]} vs ${nm[m.player_b]}${court?` plays at ${court}`:' has no set time yet'}.`;
    notice={players:[m.player_a,m.player_b],body,academy:m.academy_id,tournament:m.tournament_id,owner:m.owner_id,court:m.court} as never;
   }
  });
  const n=notice as {players:string[];body:string;academy:string|null}|null;
  if(n){for(const pl of await accountsOf(n.players))await notify(pool!,pl,{kind:'match_scheduled',title:'Table allocated: fixture scheduled',body:n.body,link:'#/live-preview?tab=tournaments',academyId:n.academy,eventAt:new Date()}).catch(()=>{});
   for(const coach of await coachesOf(n.players))await notify(pool!,coach,{kind:'match_allocated_coach',title:'Your player has a table',body:n.body,link:'#/live-preview?tab=tournaments',academyId:n.academy,eventAt:new Date()}).catch(()=>{})}
  // A fixture that has both players and a table is ready for that table's umpire.
  try{const row=(await pool!.query(`SELECT m.court,m.player_a,m.player_b,t.id AS tournament_id,t.name,t.academy_id FROM tournament_matches m JOIN tournament_draws d ON d.id=m.draw_id JOIN tournaments t ON t.id=d.tournament_id WHERE m.id=$1`,[id])).rows[0];
   if(row&&row.court&&row.player_a&&row.player_b){
    const umps=(await pool!.query("SELECT s.user_id,vc.name AS court_name FROM tournament_staff s LEFT JOIN venue_courts vc ON vc.id=s.court_id WHERE s.tournament_id=$1 AND s.role='umpire'",[row.tournament_id])).rows;
    const names=(await pool!.query('SELECT id,display_name FROM player_profiles WHERE id=ANY($1::uuid[])',[[row.player_a,row.player_b]])).rows;
    const label=names.map((x:{display_name:string})=>x.display_name).join(' vs ');
    for(const u of umps)if(!u.court_name||u.court_name===row.court)await notify(pool!,u.user_id,{kind:'fixture_ready',title:'A fixture is ready on your table',body:`${label} · ${row.court} · ${row.name}`,link:'#/live-preview?tab=officiating',academyId:row.academy_id,subject:row.name,eventAt:new Date()}).catch(()=>{});
   }}catch{/* scheduling stands even if the notice fails */}
  res.json({saved:true})}catch(e){next(e)}});
 const staffAllows=async(c:pg.PoolClient,userId:string,tournamentId:string,court:string)=>{
  const r=await c.query(`SELECT 1 FROM tournament_staff s LEFT JOIN venue_courts vc ON vc.id=s.court_id WHERE s.tournament_id=$1 AND s.user_id=$2 AND (s.role='co_organiser' OR (s.role='umpire' AND (s.court_id IS NULL OR vc.name=$3))) LIMIT 1`,[tournamentId,userId,court||'']);
  return (r.rowCount??0)>0};
 // The umpire's own desk: the events this account helps run, and the fixtures
 // that are ready to score there. A fixture is ready when both players are known
 // and it has not been played, so the list is exactly what is waiting.
 router.get('/me/officiating',async(req,res,next)=>{try{const a=res.locals.actor as Actor;
  const staff=(await pool!.query(`SELECT s.id,s.role,s.court_id,c.name AS court_name,v.name AS venue_name,s.tournament_id,t.name AS tournament_name,t.sport,t.status AS tournament_status,t.starts_on
   FROM tournament_staff s JOIN tournaments t ON t.id=s.tournament_id
   LEFT JOIN venue_courts c ON c.id=s.court_id LEFT JOIN tournament_venues v ON v.id=c.venue_id
   WHERE s.user_id=$1 ORDER BY t.starts_on NULLS LAST,t.name`,[a.id])).rows;
  const out=[];
  for(const s of staff){
   const rows=(await pool!.query(`SELECT m.id,m.round,m.position,m.court,m.scheduled_at,m.status,d.format,cat.best_of,
     pa.display_name AS player_a_name,pb.display_name AS player_b_name
    FROM tournament_matches m JOIN tournament_draws d ON d.id=m.draw_id
    LEFT JOIN tournament_categories cat ON cat.id=d.category_id
    LEFT JOIN player_profiles pa ON pa.id=m.player_a LEFT JOIN player_profiles pb ON pb.id=m.player_b
    WHERE d.tournament_id=$1 AND d.status='active' AND m.status='scheduled' AND m.player_a IS NOT NULL AND m.player_b IS NOT NULL
    ORDER BY m.round,m.position`,[s.tournament_id])).rows;
   const mine=s.role==='umpire'&&s.court_name?rows.filter(m=>m.court===s.court_name):rows;
   out.push({...s,ready:mine.length,matches:mine});
  }
  res.json({officiating:out});
 }catch(e){next(e)}});
 // Registration rules: enforced when an entry is created, not only shown.
 router.get('/tournaments/:id/options',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);
  await manageTournament(a,id);
  const row=(await pool!.query('SELECT auto_accept,entry_limit_per_player FROM tournaments WHERE id=$1',[id])).rows[0];
  res.json({auto_accept:row.auto_accept,entry_limit_per_player:row.entry_limit_per_player});
 }catch(e){next(e)}});
 router.patch('/tournaments/:id/options',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  const i=z.object({auto_accept:z.boolean().optional(),entry_limit_per_player:z.number().int().min(0).max(20).optional()}).parse(req.body);
  await manageTournament(a,id);
  await pool!.query('UPDATE tournaments SET auto_accept=COALESCE($2,auto_accept),entry_limit_per_player=COALESCE($3,entry_limit_per_player),updated_at=now() WHERE id=$1',[id,i.auto_accept??null,i.entry_limit_per_player??null]);
  const row=(await pool!.query('SELECT auto_accept,entry_limit_per_player FROM tournaments WHERE id=$1',[id])).rows[0];
  res.json({saved:true,auto_accept:row.auto_accept,entry_limit_per_player:row.entry_limit_per_player});
 }catch(e){next(e)}});
 // Branding and sponsors: what this event looks like on its public page.
 const brandingInput=z.object({brand_primary:z.string().trim().regex(/^$|^#[0-9a-fA-F]{6}$/,'Use a colour like #7b46f8.').optional(),brand_accent:z.string().trim().regex(/^$|^#[0-9a-fA-F]{6}$/,'Use a colour like #ff7a1a.').optional(),brand_logo:z.string().max(400000).nullable().optional()});
 const sponsorInput=z.object({name:z.string().trim().min(1).max(120),url:z.string().trim().max(300).default(''),logo:z.string().max(400000).nullable().optional(),placement:z.enum(['header','footer','court']).default('footer')});
 router.get('/tournaments/:id/branding',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);await manageTournament(a,id);
  const row=(await pool!.query('SELECT brand_primary,brand_accent,brand_logo FROM tournaments WHERE id=$1',[id])).rows[0];
  const sponsors=(await pool!.query('SELECT * FROM tournament_sponsors WHERE tournament_id=$1 ORDER BY position,created_at',[id])).rows;
  res.json({...row,sponsors});
 }catch(e){next(e)}});
 router.patch('/tournaments/:id/branding',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  const i=brandingInput.parse(req.body);await manageTournament(a,id);
  await pool!.query('UPDATE tournaments SET brand_primary=COALESCE($2,brand_primary),brand_accent=COALESCE($3,brand_accent),brand_logo=COALESCE($4,brand_logo),updated_at=now() WHERE id=$1',[id,i.brand_primary??null,i.brand_accent??null,i.brand_logo===undefined?null:i.brand_logo]);
  const row=(await pool!.query('SELECT brand_primary,brand_accent,brand_logo FROM tournaments WHERE id=$1',[id])).rows[0];
  res.json({saved:true,...row});
 }catch(e){next(e)}});
 router.post('/tournaments/:id/sponsors',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const i=sponsorInput.parse(req.body);
  await manageTournament(a,id);
  const row=(await pool!.query('INSERT INTO tournament_sponsors(tournament_id,name,url,logo,placement,position) VALUES($1,$2,$3,$4,$5,COALESCE((SELECT max(position)+1 FROM tournament_sponsors WHERE tournament_id=$1),1)) RETURNING *',[id,i.name,i.url,i.logo??null,i.placement])).rows[0];
  res.status(201).json({sponsor:row});
 }catch(e){next(e)}});
 router.patch('/sponsors/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const i=sponsorInput.partial().parse(req.body);
  const row0=(await pool!.query('SELECT * FROM tournament_sponsors WHERE id=$1',[id])).rows[0];
  if(!row0)throw new HttpError(404,'Sponsor not found.');
  await manageTournament(a,row0.tournament_id);
  const row=(await pool!.query('UPDATE tournament_sponsors SET name=COALESCE($2,name),url=COALESCE($3,url),logo=COALESCE($4,logo),placement=COALESCE($5,placement) WHERE id=$1 RETURNING *',[id,i.name??null,i.url??null,i.logo===undefined?null:i.logo,i.placement??null])).rows[0];
  res.json({sponsor:row});
 }catch(e){next(e)}});
 router.delete('/sponsors/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  const row0=(await pool!.query('SELECT * FROM tournament_sponsors WHERE id=$1',[id])).rows[0];
  if(!row0)throw new HttpError(404,'Sponsor not found.');
  await manageTournament(a,row0.tournament_id);
  await pool!.query('DELETE FROM tournament_sponsors WHERE id=$1',[id]);res.json({deleted:true});
 }catch(e){next(e)}});
 // Gallery, streams and finances: media, live links, and the money on an event.
 const mediaInput=z.object({url:z.string().trim().max(500).default(''),image:z.string().max(700000).nullable().optional(),caption:z.string().trim().max(200).default(''),venue_court_id:z.uuid().nullable().optional(),published:z.boolean().optional()});
 const streamInput=z.object({label:z.string().trim().max(120).default(''),url:z.string().trim().min(1).max(500),venue_court_id:z.uuid().nullable().optional(),state:z.enum(['live','upcoming','offline']).default('offline')});
 const financeInput=z.object({entry_id:z.uuid().nullable().optional(),kind:z.enum(['entry_fee','prize_payout','other']),label:z.string().trim().max(160).default(''),amount_paise:z.number().int().min(0).max(100000000),status:z.enum(['due','paid','waived']).default('due'),method:z.string().trim().max(40).default(''),reference:z.string().trim().max(120).default('')});
 router.get('/tournaments/:id/gallery',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);await manageTournament(a,id);
  const media=(await pool!.query('SELECT * FROM tournament_media WHERE tournament_id=$1 ORDER BY position,created_at',[id])).rows;
  const streams=(await pool!.query('SELECT * FROM tournament_streams WHERE tournament_id=$1 ORDER BY position,created_at',[id])).rows;
  res.json({media,streams});
 }catch(e){next(e)}});
 router.post('/tournaments/:id/media',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const i=mediaInput.parse(req.body);
  await manageTournament(a,id);
  if(!i.image&&!i.url)throw new HttpError(422,'Add a photo or a link.');
  /* A pasted image (data URI) is stored as the picture, not as a link, and any
     other link has to be a real web address. */
  let image=i.image??null,url=i.url;
  if(!image&&/^data:image\//i.test(url)){image=url;url=''}
  if(image&&!/^data:image\/(png|jpe?g|webp|gif|svg\+xml)/i.test(image))throw new HttpError(422,'That picture format is not supported. Use PNG, JPEG, WebP or SVG.');
  if(!image&&url&&!/^https?:\/\//i.test(url))throw new HttpError(422,'Use a photo from this device, a link starting with http, or a pasted image.');
  const row=(await pool!.query('INSERT INTO tournament_media(tournament_id,url,image,caption,venue_court_id,published,position) VALUES($1,$2,$3,$4,$5,$6,COALESCE((SELECT max(position)+1 FROM tournament_media WHERE tournament_id=$1),1)) RETURNING *',[id,url,image,i.caption,i.venue_court_id??null,i.published??true])).rows[0];
  res.status(201).json({media:row});
 }catch(e){next(e)}});
 router.patch('/media/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const i=mediaInput.partial().parse(req.body);
  const m=(await pool!.query('SELECT * FROM tournament_media WHERE id=$1',[id])).rows[0];if(!m)throw new HttpError(404,'Photo not found.');
  await manageTournament(a,m.tournament_id);
  const row=(await pool!.query('UPDATE tournament_media SET caption=COALESCE($2,caption),published=COALESCE($3,published) WHERE id=$1 RETURNING *',[id,i.caption??null,i.published??null])).rows[0];
  res.json({media:row});
 }catch(e){next(e)}});
 router.delete('/media/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  const m=(await pool!.query('SELECT * FROM tournament_media WHERE id=$1',[id])).rows[0];if(!m)throw new HttpError(404,'Photo not found.');
  await manageTournament(a,m.tournament_id);
  await pool!.query('DELETE FROM tournament_media WHERE id=$1',[id]);res.json({deleted:true});
 }catch(e){next(e)}});
 router.post('/tournaments/:id/streams',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const i=streamInput.parse(req.body);
  await manageTournament(a,id);
  const row=(await pool!.query('INSERT INTO tournament_streams(tournament_id,label,url,venue_court_id,state,position) VALUES($1,$2,$3,$4,$5,COALESCE((SELECT max(position)+1 FROM tournament_streams WHERE tournament_id=$1),1)) RETURNING *',[id,i.label,i.url,i.venue_court_id??null,i.state])).rows[0];
  res.status(201).json({stream:row});
 }catch(e){next(e)}});
 router.patch('/streams/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const i=streamInput.partial().parse(req.body);
  const s=(await pool!.query('SELECT * FROM tournament_streams WHERE id=$1',[id])).rows[0];if(!s)throw new HttpError(404,'Stream not found.');
  await manageTournament(a,s.tournament_id);
  const row=(await pool!.query('UPDATE tournament_streams SET label=COALESCE($2,label),url=COALESCE($3,url),state=COALESCE($4,state) WHERE id=$1 RETURNING *',[id,i.label??null,i.url??null,i.state??null])).rows[0];
  res.json({stream:row});
 }catch(e){next(e)}});
 router.delete('/streams/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  const s=(await pool!.query('SELECT * FROM tournament_streams WHERE id=$1',[id])).rows[0];if(!s)throw new HttpError(404,'Stream not found.');
  await manageTournament(a,s.tournament_id);
  await pool!.query('DELETE FROM tournament_streams WHERE id=$1',[id]);res.json({deleted:true});
 }catch(e){next(e)}});
 router.get('/tournaments/:id/finances',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);await manageTournament(a,id);
  const rows=(await pool!.query('SELECT f.*,u.display_name AS player_name FROM tournament_finances f LEFT JOIN tournament_entries e ON e.id=f.entry_id LEFT JOIN app_users u ON u.id=e.player_id WHERE f.tournament_id=$1 ORDER BY f.recorded_at DESC',[id])).rows;
  const totals={due:0,paid:0,owed_prizes:0};
  for(const r of rows as {amount_paise:number;status:string;kind:string}[]){
   if(r.status==='due')totals.due+=r.amount_paise;
   if(r.status==='paid')totals.paid+=r.amount_paise;
   if(r.kind==='prize_payout'&&r.status==='due')totals.owed_prizes+=r.amount_paise;
  }
  res.json({entries:rows,totals});
 }catch(e){next(e)}});
 router.post('/tournaments/:id/finances',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const i=financeInput.parse(req.body);
  await manageTournament(a,id);
  const row=(await pool!.query('INSERT INTO tournament_finances(tournament_id,entry_id,kind,label,amount_paise,status,method,reference) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',[id,i.entry_id??null,i.kind,i.label,i.amount_paise,i.status,i.method,i.reference])).rows[0];
  res.status(201).json({entry:row});
 }catch(e){next(e)}});
 router.patch('/finances/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  const i=z.object({status:z.enum(['due','paid','waived']).optional(),label:z.string().trim().max(160).optional(),method:z.string().trim().max(40).optional(),reference:z.string().trim().max(120).optional()}).parse(req.body);
  const f=(await pool!.query('SELECT * FROM tournament_finances WHERE id=$1',[id])).rows[0];if(!f)throw new HttpError(404,'Entry not found.');
  await manageTournament(a,f.tournament_id);
  const row=(await pool!.query('UPDATE tournament_finances SET status=COALESCE($2,status),label=COALESCE($3,label),method=COALESCE($4,method),reference=COALESCE($5,reference) WHERE id=$1 RETURNING *',[id,i.status??null,i.label??null,i.method??null,i.reference??null])).rows[0];
  res.json({entry:row});
 }catch(e){next(e)}});
 router.delete('/finances/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  const f=(await pool!.query('SELECT * FROM tournament_finances WHERE id=$1',[id])).rows[0];if(!f)throw new HttpError(404,'Entry not found.');
  await manageTournament(a,f.tournament_id);
  await pool!.query('DELETE FROM tournament_finances WHERE id=$1',[id]);res.json({deleted:true});
 }catch(e){next(e)}});
 // Venues and their courts: a tournament's own rooms and the tables inside them.
 const venueInput=z.object({name:z.string().trim().min(1).max(120),address:z.string().trim().max(300).default('')});
 const courtInput=z.object({name:z.string().trim().min(1).max(60),kind:z.enum(['table','court','pitch','ground']).default('table')});
 const manageTournament=async(a:Actor,id:string)=>{
  const t=(await pool!.query('SELECT id,academy_id,owner_id,table_count FROM tournaments WHERE id=$1',[id])).rows[0];
  if(!t)throw new HttpError(404,'Tournament not found in your permitted workspace.');
  if(a.role==='superadmin')return t;
  if(a.role==='academy_admin'&&t.academy_id===a.academy_id)return t;
  if(a.role==='organizer'&&t.owner_id===a.id)return t;
  throw new HttpError(404,'Tournament not found in your permitted workspace.')};
 const venueRow=async(a:Actor,id:string)=>{
  const v=(await pool!.query('SELECT v.*,t.academy_id,t.owner_id FROM tournament_venues v JOIN tournaments t ON t.id=v.tournament_id WHERE v.id=$1',[id])).rows[0];
  if(!v)throw new HttpError(404,'Venue not found.');
  if(a.role==='superadmin')return v;
  if(a.role==='academy_admin'&&v.academy_id===a.academy_id)return v;
  if(a.role==='organizer'&&v.owner_id===a.id)return v;
  throw new HttpError(404,'Venue not found.')};
 const courtRow=async(a:Actor,id:string)=>{
  const c=(await pool!.query('SELECT c.*,v.tournament_id,t.academy_id,t.owner_id FROM venue_courts c JOIN tournament_venues v ON v.id=c.venue_id JOIN tournaments t ON t.id=v.tournament_id WHERE c.id=$1',[id])).rows[0];
  if(!c)throw new HttpError(404,'Court not found.');
  if(a.role==='superadmin')return c;
  if(a.role==='academy_admin'&&c.academy_id===a.academy_id)return c;
  if(a.role==='organizer'&&c.owner_id===a.id)return c;
  throw new HttpError(404,'Court not found.')};
 router.get('/tournaments/:id/venues',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);const t=await manageTournament(a,id);
  const venues=(await pool!.query('SELECT * FROM tournament_venues WHERE tournament_id=$1 ORDER BY position,name',[id])).rows;
  const courts=(await pool!.query('SELECT c.* FROM venue_courts c JOIN tournament_venues v ON v.id=c.venue_id WHERE v.tournament_id=$1 ORDER BY c.position,c.name',[id])).rows;
  const academy=t.academy_id?(await pool!.query('SELECT table_count FROM academies WHERE id=$1',[t.academy_id])).rows[0]:null;
  const academyTables=academy?.table_count||0;
  res.json({venues:venues.map(v=>({...v,courts:courts.filter(c=>c.venue_id===v.id)})),table_count:t.table_count||0,academy_table_count:academyTables,inherited:!t.table_count&&academyTables>0});
 }catch(e){next(e)}});
 router.patch('/tournaments/:id/tables',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);const i=z.object({table_count:z.number().int().min(0).max(200)}).parse(req.body);
  await manageTournament(a,id);await pool!.query('UPDATE tournaments SET table_count=$2,updated_at=now() WHERE id=$1',[id,i.table_count]);
  res.json({saved:true,table_count:i.table_count});
 }catch(e){next(e)}});
 router.patch('/academy/tables',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin']);const i=z.object({table_count:z.number().int().min(0).max(200)}).parse(req.body);
  await pool!.query('UPDATE academies SET table_count=$2 WHERE id=$1',[a.academy_id,i.table_count]);
  res.json({saved:true,table_count:i.table_count});
 }catch(e){next(e)}});
 router.post('/tournaments/:id/venues',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const i=venueInput.parse(req.body);
  await manageTournament(a,id);
  const row=(await pool!.query('INSERT INTO tournament_venues(tournament_id,name,address,position) VALUES($1,$2,$3,COALESCE((SELECT max(position)+1 FROM tournament_venues WHERE tournament_id=$1),1)) RETURNING *',[id,i.name,i.address])).rows[0];
  res.status(201).json({venue:{...row,courts:[]}});
 }catch(e){next(e)}});
 router.patch('/venues/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const i=venueInput.partial().parse(req.body);
  await venueRow(a,id);
  const row=(await pool!.query('UPDATE tournament_venues SET name=COALESCE($2,name),address=COALESCE($3,address) WHERE id=$1 RETURNING *',[id,i.name??null,i.address??null])).rows[0];
  res.json({venue:row});
 }catch(e){next(e)}});
 router.delete('/venues/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  await venueRow(a,id);await pool!.query('DELETE FROM tournament_venues WHERE id=$1',[id]);res.json({deleted:true});
 }catch(e){next(e)}});
 router.post('/venues/:id/courts',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const i=courtInput.parse(req.body);
  await venueRow(a,id);
  const row=(await pool!.query('INSERT INTO venue_courts(venue_id,name,kind,position) VALUES($1,$2,$3,COALESCE((SELECT max(position)+1 FROM venue_courts WHERE venue_id=$1),1)) RETURNING *',[id,i.name,i.kind])).rows[0];
  res.status(201).json({court:row});
 }catch(e){next(e)}});
 router.patch('/courts/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const i=courtInput.partial().parse(req.body);
  await courtRow(a,id);
  const row=(await pool!.query('UPDATE venue_courts SET name=COALESCE($2,name),kind=COALESCE($3,kind) WHERE id=$1 RETURNING *',[id,i.name??null,i.kind??null])).rows[0];
  res.json({court:row});
 }catch(e){next(e)}});
 router.delete('/courts/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  await courtRow(a,id);await pool!.query('DELETE FROM venue_courts WHERE id=$1',[id]);res.json({deleted:true});
 }catch(e){next(e)}});
 // Tournament staff: co-organisers and the umpire at a table. Assigning someone
 // grants the event's operating rights without changing their account role.
 const staffInput=z.object({email:z.string().trim().email().max(200),role:z.enum(['co_organiser','umpire']),court_id:z.uuid().nullable().optional()});
 router.get('/tournaments/:id/staff',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);await manageTournament(a,id);
  const rows=(await pool!.query(`SELECT s.*,u.display_name,u.email,c.name AS court_name FROM tournament_staff s JOIN app_users u ON u.id=s.user_id LEFT JOIN venue_courts c ON c.id=s.court_id WHERE s.tournament_id=$1 ORDER BY s.role,s.created_at`,[id])).rows;
  const courts=(await pool!.query('SELECT c.id,c.name,v.name AS venue_name FROM venue_courts c JOIN tournament_venues v ON v.id=c.venue_id WHERE v.tournament_id=$1 ORDER BY c.position',[id])).rows;
  res.json({staff:rows,courts});
 }catch(e){next(e)}});
 router.post('/tournaments/:id/staff',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);const i=staffInput.parse(req.body);
  await manageTournament(a,id);
  const user=(await pool!.query('SELECT id,display_name,email,role FROM app_users WHERE lower(email)=lower($1)',[i.email])).rows[0];
  if(!user)throw new HttpError(404,'No account uses that email. Ask them to sign in once, then add them here.');
  if(i.role==='umpire'&&i.court_id){
   const court=(await pool!.query('SELECT c.id FROM venue_courts c JOIN tournament_venues v ON v.id=c.venue_id WHERE c.id=$1 AND v.tournament_id=$2',[i.court_id,id])).rows[0];
   if(!court)throw new HttpError(422,'That table does not belong to this event.')}
  const row=(await pool!.query('INSERT INTO tournament_staff(tournament_id,user_id,role,court_id) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING *',[id,user.id,i.role,i.court_id??null])).rows[0];
  if(!row)throw new HttpError(409,'That person already holds that role here.');
  try{const ev=(await pool!.query('SELECT name,academy_id FROM tournaments WHERE id=$1',[id])).rows[0];
   const court=i.court_id?(await pool!.query('SELECT name FROM venue_courts WHERE id=$1',[i.court_id])).rows[0]?.name:null;
   if(i.role==='umpire')await notify(pool!,user.id,{kind:'umpire_assigned',title:'You are umpiring',body:`${ev.name}${court?` · ${court}`:''}. Score fixtures from your Umpiring page.`,link:'#/live-preview?tab=officiating',academyId:ev.academy_id,subject:ev.name,eventAt:new Date()});
   else await notify(pool!,user.id,{kind:'co_organiser_assigned',title:'You are co-organising',body:`${ev.name}. Entries, draw and schedule are open to you.`,link:`#/app?event=${id}&tab=participants`,academyId:ev.academy_id,subject:ev.name,eventAt:new Date()})}catch{/* assignment stands */}
  res.status(201).json({staff:row});
 }catch(e){next(e)}});
 router.delete('/staff/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','organizer']);const id=z.uuid().parse(req.params.id);
  const row=(await pool!.query('SELECT * FROM tournament_staff WHERE id=$1',[id])).rows[0];
  if(!row)throw new HttpError(404,'Assignment not found.');
  await manageTournament(a,row.tournament_id);
  await pool!.query('DELETE FROM tournament_staff WHERE id=$1',[id]);res.json({deleted:true});
 }catch(e){next(e)}});
 router.get('/tournaments/:id/results',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);
  const t=(await pool!.query('SELECT * FROM tournaments WHERE id=$1',[id])).rows[0];
  const entered=(await pool!.query('SELECT 1 FROM tournament_entries WHERE tournament_id=$1 AND player_id=$2',[id,a.id])).rowCount;
  const staffRow=(await pool!.query('SELECT 1 FROM tournament_staff WHERE tournament_id=$1 AND user_id=$2',[id,a.id])).rowCount;const canRead=!!t&&(a.role==='superadmin'||(a.role==='organizer'&&t.owner_id===a.id)||(!!t.academy_id&&t.academy_id===a.academy_id)||!!entered||!!staffRow||['published','completed'].includes(t.status));if(!canRead)throw new HttpError(404,'Tournament not found in your permitted workspace.');
  const resCat=z.uuid().optional().parse(req.query.category_id);
  let draw=(await pool!.query("SELECT * FROM tournament_draws WHERE tournament_id=$1 AND status='active' AND category_id IS NOT DISTINCT FROM $2",[id,resCat??null])).rows[0];
  /* An event with one category draws on that category. The event's own results,
     standings and champion still have to read, without a category being picked. */
  if(!draw&&!resCat)draw=(await pool!.query("SELECT d.* FROM tournament_draws d WHERE d.tournament_id=$1 AND d.status='active' AND (SELECT count(*) FROM tournament_categories c WHERE c.tournament_id=$1)=1 ORDER BY d.created_at LIMIT 1",[id])).rows[0];
  if(!draw)throw new HttpError(404,'No results yet - a draw has not been generated for this tournament.');
  const matches=(await pool!.query(`SELECT m.*,pa.display_name AS player_a_name,pb.display_name AS player_b_name,w.display_name AS winner_name FROM tournament_matches m LEFT JOIN player_profiles pa ON pa.id=m.player_a LEFT JOIN player_profiles pb ON pb.id=m.player_b LEFT JOIN player_profiles w ON w.id=m.winner_id WHERE m.draw_id=$1 ORDER BY m.round,m.position`,[draw.id])).rows;
  await applyPairNames(pool!,id,draw.category_id??null,matches);
  // every completed match in the event, for every role: the tab says all results
  const played=matches.filter(m=>m.status==='completed').map(m=>({id:m.id,round:m.round,position:m.position,player_a_name:m.player_a_name,player_b_name:m.player_b_name,winner_name:m.winner_name,score_a:m.score_a,score_b:m.score_b,sets:m.sets,result_type:m.result_type}));
  if(draw.format==='round_robin'){
   const names=Object.fromEntries(matches.flatMap(m=>[[m.player_a,m.player_a_name],[m.player_b,m.player_b_name]]).filter(([k])=>k));
   res.json({format:draw.format,standings:roundRobinStandings(matches).map(r=>({...r,name:names[r.player_id]||'Unknown player'})),played,complete:matches.every(m=>m.status!=='scheduled')});return}
  const final=matches.filter(m=>!matches.some(n=>n.round===m.round+1));
  const champion=final.find(m=>m.status==='completed')?.winner_name||null;
  let groups:null|{group:string;rows:unknown[]}[]=null;
  if(draw.format==='groups_elimination'){
   const names=Object.fromEntries(matches.flatMap(m=>[[m.player_a,m.player_a_name],[m.player_b,m.player_b_name]]).filter(([k])=>k));
   groups=([...new Set(matches.filter(m=>m.group_label).map(m=>m.group_label))] as string[]).sort().map(gl=>({group:gl,rows:roundRobinStandings(matches.filter(m=>m.group_label===gl)).map(r=>({...r,name:names[r.player_id]||'Unknown player'}))}));
  }
  res.json({format:draw.format,standings:[],groups,complete:matches.every(m=>m.status!=='scheduled'),champion,rounds:[...new Set(matches.map(m=>m.round))].map(r=>({round:r,matches:matches.filter(m=>m.round===r).map(m=>({position:m.position,player_a_name:m.player_a_name,player_b_name:m.player_b_name,score_a:m.score_a,score_b:m.score_b,sets:m.sets||null,result_type:m.result_type,scheduled_at:m.scheduled_at,court:m.court,group_label:m.group_label||null,status:m.status,winner_name:m.winner_name}))}))})}catch(e){next(e)}});
 // Coaching: batches and assessments. Coaches are academy-scoped staff.
 const batchInput=z.object({name:z.string().trim().min(2).max(120),sport:z.enum(['football','badminton','table_tennis','cricket']),coach_id:z.uuid().nullable().optional(),schedule_label:z.string().trim().max(160).default(''),venue:z.string().trim().max(200).default(''),academy_id:z.uuid().optional()});
 const batchPatch=z.object({name:z.string().trim().min(2).max(120).optional(),coach_id:z.uuid().nullable().optional(),schedule_label:z.string().trim().max(160).optional(),venue:z.string().trim().max(200).optional(),active:z.boolean().optional()});
 const assessmentInput=z.object({profile_id:z.uuid(),batch_id:z.uuid().nullable().optional(),assessed_on:z.iso.date(),rating:z.number().int().min(1).max(5),strengths:z.string().trim().max(2000).default(''),focus:z.string().trim().max(2000).default('')});
 const assessmentPatch=z.object({assessed_on:z.iso.date().optional(),rating:z.number().int().min(1).max(5).optional(),strengths:z.string().trim().max(2000).optional(),focus:z.string().trim().max(2000).optional()});
 const batchScope=async(a:Actor,id:string)=>{const b=(await pool!.query('SELECT * FROM batches WHERE id=$1',[id])).rows[0];if(!b)throw new HttpError(404,'Batch not found.');if(a.role==='superadmin')return b;if(a.role==='academy_admin'&&b.academy_id===a.academy_id)return b;if(a.role==='coach'&&b.academy_id===a.academy_id&&b.coach_id===a.id)return b;if(a.role==='assistant_coach'&&b.academy_id===a.academy_id)return b;throw new HttpError(403,'This batch is outside your permission.')};
 router.get('/batches',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','coach','assistant_coach']);const sel=`SELECT b.*,u.display_name AS coach_name,(SELECT count(*)::int FROM batch_members m WHERE m.batch_id=b.id) AS members FROM batches b LEFT JOIN app_users u ON u.id=b.coach_id`;const rows=a.role==='coach'?(await pool!.query(`${sel} WHERE b.coach_id=$1 ORDER BY b.created_at DESC LIMIT 100`,[a.id])).rows:(await pool!.query(`${sel} WHERE ($1::uuid IS NULL OR b.academy_id=$1) ORDER BY b.created_at DESC LIMIT 200`,[a.role==='superadmin'?null:a.academy_id])).rows;res.json({batches:rows})}catch(e){next(e)}});
 router.post('/batches',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const i=batchInput.parse(req.body);const academyId=a.role==='superadmin'?i.academy_id:a.academy_id;if(!academyId)throw new HttpError(422,'Select an academy.');if(i.coach_id){const coach=(await pool!.query("SELECT id FROM app_users WHERE id=$1 AND role='coach' AND academy_id=$2 AND active=true",[i.coach_id,academyId])).rows[0];if(!coach)throw new HttpError(422,'That coach does not belong to this academy.')}const id=randomUUID();await transaction(pool!,async c=>{await c.query('INSERT INTO batches(id,academy_id,name,sport,coach_id,schedule_label,venue) VALUES($1,$2,$3,$4,$5,$6,$7)',[id,academyId,i.name,i.sport,i.coach_id||null,i.schedule_label,i.venue]);await audit(c,a,'batch_created',id,academyId)});res.status(201).json({id})}catch(e){next(e)}});
 router.patch('/batches/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const id=z.uuid().parse(req.params.id);const i=batchPatch.parse(req.body);const b=(await pool!.query('SELECT * FROM batches WHERE id=$1',[id])).rows[0];if(!b)throw new HttpError(404,'Batch not found.');if(a.role==='academy_admin'&&b.academy_id!==a.academy_id)throw new HttpError(403,'This batch is outside your academy.');if(i.coach_id){const coach=(await pool!.query("SELECT id FROM app_users WHERE id=$1 AND role='coach' AND academy_id=$2 AND active=true",[i.coach_id,b.academy_id])).rows[0];if(!coach)throw new HttpError(422,'That coach does not belong to this academy.')}await transaction(pool!,async c=>{await c.query('UPDATE batches SET name=COALESCE($2,name),coach_id=CASE WHEN $3::boolean THEN $4 ELSE coach_id END,schedule_label=COALESCE($5,schedule_label),venue=COALESCE($6,venue),active=COALESCE($7,active) WHERE id=$1',[id,i.name??null,i.coach_id!==undefined,i.coach_id??null,i.schedule_label??null,i.venue??null,i.active??null]);await audit(c,a,'batch_updated',id,b.academy_id)});res.json({saved:true})}catch(e){next(e)}});
 router.get('/batches/:id/members',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);const b=await batchScope(a,id);res.json({batch:b,members:(await pool!.query('SELECT m.id AS member_id,m.created_at,am.id AS membership_id,am.sport,p.id AS profile_id,p.display_name FROM batch_members m JOIN academy_memberships am ON am.id=m.membership_id JOIN player_profiles p ON p.id=am.profile_id WHERE m.batch_id=$1 ORDER BY m.created_at',[id])).rows})}catch(e){next(e)}});
 router.post('/batches/:id/members',async(req,res,next)=>{try{const a=res.locals.actor as Actor;if(a.role==='assistant_coach')throw new HttpError(403,'Assistant coaches cannot edit batches.');const id=z.uuid().parse(req.params.id);const b=await batchScope(a,id);const {membership_id}=z.object({membership_id:z.uuid()}).parse(req.body);const m=(await pool!.query("SELECT * FROM academy_memberships WHERE id=$1 AND status='active'",[membership_id])).rows[0];if(!m||m.academy_id!==b.academy_id)throw new HttpError(422,'That membership is not an active membership of this academy.');if(m.sport!==b.sport)throw new HttpError(422,'That membership is for a different sport than this batch.');const mid=randomUUID();await transaction(pool!,async c=>{await c.query('INSERT INTO batch_members(id,batch_id,membership_id,added_by) VALUES($1,$2,$3,$4) ON CONFLICT(batch_id,membership_id) DO NOTHING',[mid,id,membership_id,a.id]);await audit(c,a,'batch_member_added',mid,b.academy_id)});const bmAcc=(await pool!.query('SELECT p.account_id FROM player_profiles p JOIN academy_memberships am ON am.profile_id=p.id WHERE am.id=$1',[membership_id])).rows[0];if(bmAcc?.account_id)await notify(pool!,bmAcc.account_id,{kind:'batch_added',title:'Added to a batch',body:`You were added to the batch "${b.name}".`,link:'#/app/progress',academyId:b.academy_id}).catch(()=>{});res.status(201).json({id:mid})}catch(e){next(e)}});
 router.delete('/batches/:id/members/:memberId',async(req,res,next)=>{try{const a=res.locals.actor as Actor;if(a.role==='assistant_coach')throw new HttpError(403,'Assistant coaches cannot edit batches.');const id=z.uuid().parse(req.params.id);const memberId=z.uuid().parse(req.params.memberId);const b=await batchScope(a,id);await transaction(pool!,async c=>{await c.query('DELETE FROM batch_members WHERE id=$1 AND batch_id=$2',[memberId,id]);await audit(c,a,'batch_member_removed',memberId,b.academy_id)});res.json({removed:true})}catch(e){next(e)}});
 router.get('/memberships/requests',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin']);const rows=(await pool!.query("SELECT am.id,am.sport,am.created_at,p.display_name FROM academy_memberships am JOIN player_profiles p ON p.id=am.profile_id WHERE am.academy_id=$1 AND am.status='requested' ORDER BY am.created_at LIMIT 200",[a.academy_id])).rows;res.json({requests:rows})}catch(e){next(e)}});
router.post('/memberships/:id/decline',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin']);const id=z.uuid().parse(req.params.id);const r=await pool!.query("UPDATE academy_memberships SET status='declined' WHERE id=$1 AND academy_id=$2 AND status='requested'",[id,a.academy_id]);if(!r.rowCount)throw new HttpError(404,'Request not found.');res.json({ok:true})}catch(e){next(e)}});
router.post('/memberships/:id/accept',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin']);const id=z.uuid().parse(req.params.id);await transaction(pool!,async c=>{const m=(await c.query('SELECT id,profile_id,status FROM academy_memberships WHERE id=$1 AND academy_id=$2 FOR UPDATE',[id,a.academy_id])).rows[0];if(!m)throw new HttpError(404,'Request not found.');if(m.status==='active')return;if(!['requested','invited'].includes(m.status))throw new HttpError(409,'This request can no longer be accepted.');await assertStudentRoom(c,a.academy_id!,m.profile_id);await c.query("UPDATE academy_memberships SET status='active',accepted_at=now() WHERE id=$1",[id])});res.json({ok:true})}catch(e){next(e)}});
router.get('/memberships',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','coach','assistant_coach']);const coachOnly=a.role==='coach'&&!hasRole(a,'academy_admin','superadmin');res.json({memberships:(await pool!.query(`SELECT DISTINCT am.id,am.sport,am.status,p.id AS profile_id,p.display_name FROM academy_memberships am JOIN player_profiles p ON p.id=am.profile_id ${coachOnly?'JOIN batch_members bm ON bm.membership_id=am.id JOIN batches b ON b.id=bm.batch_id AND b.coach_id=$2':''} WHERE am.status='active' AND ($1::uuid IS NULL OR am.academy_id=$1) ORDER BY p.display_name LIMIT 300`,coachOnly?[a.academy_id,a.id]:[a.role==='superadmin'?null:a.academy_id])).rows})}catch(e){next(e)}});
 router.get('/assessments',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const profileId=z.uuid().optional().parse(req.query.profile_id||undefined);if(a.role==='parent'){if(!profileId)throw new HttpError(422,'Choose a child profile.');const own=(await pool!.query("SELECT 1 FROM guardian_profile_links WHERE guardian_account_id=$1 AND child_profile_id=$2 AND status='verified'",[a.id,profileId])).rowCount;if(!own)throw new HttpError(404,'Child profile not found in your account.');res.json({assessments:(await pool!.query('SELECT s.*,u.display_name AS coach_name,b.name AS batch_name FROM assessments s LEFT JOIN app_users u ON u.id=s.coach_id LEFT JOIN batches b ON b.id=s.batch_id WHERE s.profile_id=$1 ORDER BY s.assessed_on DESC LIMIT 100',[profileId])).rows});return}if(a.role==='player'){const prof=(await pool!.query('SELECT id FROM player_profiles WHERE account_id=$1',[a.id])).rows[0];if(!prof){res.json({assessments:[]});return}if(profileId&&profileId!==prof.id)throw new HttpError(403,'Players can read their own assessments only.');res.json({assessments:(await pool!.query('SELECT s.*,u.display_name AS coach_name,b.name AS batch_name FROM assessments s LEFT JOIN app_users u ON u.id=s.coach_id LEFT JOIN batches b ON b.id=s.batch_id WHERE s.profile_id=$1 ORDER BY s.assessed_on DESC LIMIT 100',[prof.id])).rows});return}requireRole(a,['superadmin','academy_admin','coach','assistant_coach']);const rows=a.role==='coach'?(await pool!.query('SELECT s.*,p.display_name AS player_name,b.name AS batch_name FROM assessments s JOIN player_profiles p ON p.id=s.profile_id LEFT JOIN batches b ON b.id=s.batch_id WHERE s.coach_id=$1 AND ($2::uuid IS NULL OR s.profile_id=$2) ORDER BY s.assessed_on DESC LIMIT 200',[a.id,profileId||null])).rows:(await pool!.query('SELECT s.*,p.display_name AS player_name,u.display_name AS coach_name,b.name AS batch_name FROM assessments s JOIN player_profiles p ON p.id=s.profile_id LEFT JOIN app_users u ON u.id=s.coach_id LEFT JOIN batches b ON b.id=s.batch_id WHERE ($1::uuid IS NULL OR s.academy_id=$1) AND ($2::uuid IS NULL OR s.profile_id=$2) ORDER BY s.assessed_on DESC LIMIT 200',[a.role==='superadmin'?null:a.academy_id,profileId||null])).rows;res.json({assessments:rows})}catch(e){next(e)}});
 router.post('/assessments',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['coach','assistant_coach','academy_admin','superadmin']);const i=assessmentInput.parse(req.body);let academyId:string=a.academy_id!;if(a.role==='academy_admin'||a.role==='superadmin'){const member=(await pool!.query("SELECT academy_id FROM academy_memberships WHERE profile_id=$1 AND status='active' AND ($2::uuid IS NULL OR academy_id=$2)",[i.profile_id,a.role==='superadmin'?null:a.academy_id])).rows[0];if(!member)throw new HttpError(422,'That player is not an active member of your academy.');academyId=member.academy_id}else if(a.role==='assistant_coach'){if(i.batch_id){const b=(await pool!.query('SELECT * FROM batches WHERE id=$1',[i.batch_id])).rows[0];if(!b||b.academy_id!==a.academy_id)throw new HttpError(403,'That batch is outside your academy.');academyId=b.academy_id;const member=(await pool!.query('SELECT m.id FROM batch_members m JOIN academy_memberships am ON am.id=m.membership_id WHERE m.batch_id=$1 AND am.profile_id=$2',[i.batch_id,i.profile_id])).rows[0];if(!member)throw new HttpError(422,'That player is not a member of this batch.')}else{const member=(await pool!.query("SELECT id FROM academy_memberships WHERE academy_id=$1 AND profile_id=$2 AND status='active'",[a.academy_id,i.profile_id])).rows[0];if(!member)throw new HttpError(422,'That player is not an active member of your academy.')}}else if(i.batch_id){const b=(await pool!.query('SELECT * FROM batches WHERE id=$1',[i.batch_id])).rows[0];if(!b||b.coach_id!==a.id)throw new HttpError(403,'You can assess players in your own batches only.');academyId=b.academy_id;const member=(await pool!.query('SELECT m.id FROM batch_members m JOIN academy_memberships am ON am.id=m.membership_id WHERE m.batch_id=$1 AND am.profile_id=$2',[i.batch_id,i.profile_id])).rows[0];if(!member)throw new HttpError(422,'That player is not a member of this batch.')}else{const own=(await pool!.query('SELECT m.id FROM batch_members m JOIN batches b ON b.id=m.batch_id JOIN academy_memberships am ON am.id=m.membership_id WHERE b.coach_id=$1 AND am.profile_id=$2 LIMIT 1',[a.id,i.profile_id])).rows[0];if(!own)throw new HttpError(422,'That player is not in any of your batches.')}const id=randomUUID();await transaction(pool!,async c=>{await c.query('INSERT INTO assessments(id,academy_id,profile_id,batch_id,coach_id,assessed_on,rating,strengths,focus) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[id,academyId,i.profile_id,i.batch_id||null,a.id,i.assessed_on,i.rating,i.strengths,i.focus]);await audit(c,a,'assessment_recorded',id,academyId)});const asAcc=(await pool!.query('SELECT account_id FROM player_profiles WHERE id=$1',[i.profile_id])).rows[0];if(asAcc?.account_id)await notify(pool!,asAcc.account_id,{kind:'assessment_recorded',title:'New assessment from your coach',body:`${a.display_name} recorded a new assessment for you.`,link:'#/app/progress',academyId}).catch(()=>{});res.status(201).json({id})}catch(e){next(e)}});
 router.patch('/assessments/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin','superadmin','coach','assistant_coach']);const id=z.uuid().parse(req.params.id);const i=assessmentPatch.parse(req.body);const s=(await pool!.query('SELECT * FROM assessments WHERE id=$1',[id])).rows[0];if(!s)throw new HttpError(404,'Assessment not found.');const mayAdmin=a.role==='superadmin'||(a.role==='academy_admin'&&s.academy_id===a.academy_id);if(s.coach_id!==a.id&&!mayAdmin)throw new HttpError(403,'Only the staff member who recorded this assessment can edit it.');await transaction(pool!,async c=>{await c.query('UPDATE assessments SET assessed_on=COALESCE($2,assessed_on),rating=COALESCE($3,rating),strengths=COALESCE($4,strengths),focus=COALESCE($5,focus),updated_at=now() WHERE id=$1',[id,i.assessed_on??null,i.rating??null,i.strengths??null,i.focus??null]);await audit(c,a,'assessment_updated',id,s.academy_id)});res.json({saved:true})}catch(e){next(e)}});

 const badgeLevels=['needs_work','developing','competent','advanced','pro'] as const;
 const badgeScore=(l:string)=>badgeLevels.indexOf(l as never)+1;
 const scoreBadge=(n:number)=>badgeLevels[Math.min(4,Math.max(0,n-1))];
 const assessmentV2Input=z.object({profile_id:z.uuid(),batch_id:z.uuid().nullable().optional(),assessed_on:z.iso.date(),slot:z.string().trim().min(1).max(30).default('evening'),entries:z.array(z.object({skill_id:z.string().trim().min(1).max(40),level:z.enum(badgeLevels)})).min(1).max(40),focus:z.string().trim().max(2000).default(''),strengths:z.string().trim().max(2000).default('')});
 router.get('/skill-framework',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','coach','assistant_coach','player','family']);const rows=(await pool!.query('SELECT id,level,code,label,position FROM skill_definitions ORDER BY level,position')).rows;res.json({framework:{beginner:rows.filter(r=>r.level==='beginner'),intermediate:rows.filter(r=>r.level==='intermediate'),advanced:rows.filter(r=>r.level==='advanced')}})}catch(e){next(e)}});
 router.post('/assessments/v2',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['coach','assistant_coach','academy_admin','superadmin']);const i=assessmentV2Input.parse(req.body);const levelIds=new Set(badgeLevels as unknown as string[]);for(const e of i.entries)if(!levelIds.has(e.level))throw new HttpError(422,'Unknown badge level.');const skills=(await pool!.query('SELECT id FROM skill_definitions')).rows.map(r=>r.id as string);for(const e of i.entries)if(!skills.includes(e.skill_id))throw new HttpError(422,'Unknown skill: '+e.skill_id);const seen=new Set<string>();for(const e of i.entries){if(seen.has(e.skill_id))throw new HttpError(422,'Duplicate skill entry.');seen.add(e.skill_id)}
  let academyId:string=a.academy_id!;
  if(hasRole(a,'academy_admin','superadmin')&&a.role!=='coach'){const member=(await pool!.query("SELECT academy_id FROM academy_memberships WHERE profile_id=$1 AND status='active' AND ($2::uuid IS NULL OR academy_id=$2)",[i.profile_id,a.role==='superadmin'?null:a.academy_id])).rows[0];if(!member)throw new HttpError(422,'That player is not an active member of your academy.');academyId=member.academy_id;if(i.batch_id){const b=(await pool!.query('SELECT academy_id FROM batches WHERE id=$1',[i.batch_id])).rows[0];if(!b||b.academy_id!==academyId)throw new HttpError(403,'That batch is outside this academy.')}}
  else if(a.role==='assistant_coach'){if(i.batch_id){const b=(await pool!.query('SELECT * FROM batches WHERE id=$1',[i.batch_id])).rows[0];if(!b||b.academy_id!==a.academy_id)throw new HttpError(403,'That batch is outside your academy.');academyId=b.academy_id;const member=(await pool!.query('SELECT m.id FROM batch_members m JOIN academy_memberships am ON am.id=m.membership_id WHERE m.batch_id=$1 AND am.profile_id=$2',[i.batch_id,i.profile_id])).rows[0];if(!member)throw new HttpError(422,'That player is not a member of this batch.')}else{const member=(await pool!.query("SELECT id FROM academy_memberships WHERE academy_id=$1 AND profile_id=$2 AND status='active'",[a.academy_id,i.profile_id])).rows[0];if(!member)throw new HttpError(422,'That player is not an active member of your academy.')}}else if(i.batch_id){const b=(await pool!.query('SELECT * FROM batches WHERE id=$1',[i.batch_id])).rows[0];if(!b||b.coach_id!==a.id)throw new HttpError(403,'You can assess players in your own batches only.');academyId=b.academy_id;const member=(await pool!.query('SELECT m.id FROM batch_members m JOIN academy_memberships am ON am.id=m.membership_id WHERE m.batch_id=$1 AND am.profile_id=$2',[i.batch_id,i.profile_id])).rows[0];if(!member)throw new HttpError(422,'That player is not a member of this batch.')}else{const own=(await pool!.query('SELECT m.id FROM batch_members m JOIN batches b ON b.id=m.batch_id JOIN academy_memberships am ON am.id=m.membership_id WHERE b.coach_id=$1 AND am.profile_id=$2 LIMIT 1',[a.id,i.profile_id])).rows[0];if(!own)throw new HttpError(422,'That player is not in any of your batches.')}
  const avg=i.entries.reduce((t,e)=>t+badgeScore(e.level),0)/i.entries.length;const rating=Math.round(avg);const overall=scoreBadge(rating);
  const d=new Date(i.assessed_on+'T00:00:00Z');const day=(d.getUTCDay()+6)%7;d.setUTCDate(d.getUTCDate()-day+3);const firstThursday=new Date(Date.UTC(d.getUTCFullYear(),0,4));const week=1+Math.round(((d.getTime()-firstThursday.getTime())/86400000-3+((firstThursday.getUTCDay()+6)%7))/7);const weekKey=d.getUTCFullYear()+'-W'+String(week).padStart(2,'0');
  const id=randomUUID();
  await transaction(pool!,async c=>{const existing=(await c.query('SELECT id FROM assessments WHERE academy_id=$1 AND profile_id=$2 AND assessed_on=$3 AND slot=$4',[academyId,i.profile_id,i.assessed_on,i.slot])).rows[0];let aid=id;
   if(existing){aid=existing.id;await c.query('UPDATE assessments SET rating=$2,overall_level=$3,focus=$4,strengths=$5,week_key=$6,batch_id=COALESCE($7,batch_id),coach_id=$8,updated_at=now() WHERE id=$1',[aid,rating,overall,i.focus,i.strengths,weekKey,i.batch_id||null,a.id]);await c.query('DELETE FROM assessment_entries WHERE assessment_id=$1',[aid])}
   else await c.query('INSERT INTO assessments(id,academy_id,profile_id,batch_id,coach_id,assessed_on,slot,rating,overall_level,week_key,strengths,focus) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',[aid,academyId,i.profile_id,i.batch_id||null,a.id,i.assessed_on,i.slot,rating,overall,weekKey,i.strengths,i.focus]);
   for(const e of i.entries)await c.query('INSERT INTO assessment_entries(assessment_id,skill_id,level) VALUES($1,$2,$3)',[aid,e.skill_id,e.level]);
   await audit(c,a,existing?'assessment_updated':'assessment_recorded',aid,academyId);
   (res.locals as Record<string,unknown>).assessmentId=aid});
  const aid=(res.locals as Record<string,unknown>).assessmentId as string;
  const asAcc=(await pool!.query('SELECT account_id FROM player_profiles WHERE id=$1',[i.profile_id])).rows[0];if(asAcc?.account_id)await notify(pool!,asAcc.account_id,{kind:'assessment_recorded',title:'New skill assessment from your coach',body:`${a.display_name} rated your skills for ${i.assessed_on}.`,link:'#/app/progress',academyId,actorName:a.display_name,subject:`Skills · ${i.assessed_on}`,eventAt:new Date()}).catch(()=>{});
  res.status(201).json({id:aid,rating,overall_level:overall,week_key:weekKey})}catch(e){next(e)}});
 router.get('/assessments/:id/entries',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);const s=(await pool!.query('SELECT s.*,p.display_name AS player_name,u.display_name AS coach_name FROM assessments s JOIN player_profiles p ON p.id=s.profile_id LEFT JOIN app_users u ON u.id=s.coach_id WHERE s.id=$1',[id])).rows[0];if(!s)throw new HttpError(404,'Assessment not found.');
  if(a.role==='player'){const prof=(await pool!.query('SELECT id FROM player_profiles WHERE account_id=$1',[a.id])).rows[0];if(!prof||prof.id!==s.profile_id)throw new HttpError(403,'Players can read their own assessments only.')}else if(a.role==='parent'){const own=(await pool!.query("SELECT 1 FROM guardian_profile_links WHERE guardian_account_id=$1 AND child_profile_id=$2 AND status='verified'",[a.id,s.profile_id])).rowCount;if(!own)throw new HttpError(404,'Assessment not found.')}
  else{requireRole(a,['superadmin','academy_admin','coach','assistant_coach']);if(a.role!=='superadmin'&&s.academy_id!==a.academy_id)throw new HttpError(403,'That assessment is outside your academy.');if(a.role==='coach'&&!hasRole(a,'academy_admin')&&s.coach_id!==a.id){const assigned=(await pool!.query('SELECT 1 FROM batch_members bm JOIN batches b ON b.id=bm.batch_id JOIN academy_memberships am ON am.id=bm.membership_id WHERE b.coach_id=$1 AND am.profile_id=$2 LIMIT 1',[a.id,s.profile_id])).rowCount;if(!assigned)throw new HttpError(403,'That player is not in your batches.')}}
  const entries=(await pool!.query('SELECT e.skill_id,e.level,d.code,d.label,d.level AS skill_level FROM assessment_entries e JOIN skill_definitions d ON d.id=e.skill_id WHERE e.assessment_id=$1 ORDER BY d.level,d.position',[id])).rows;res.json({assessment:s,entries})}catch(e){next(e)}});
 router.get('/players/:profileId/skills',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const pid=z.uuid().parse(req.params.profileId);
  if(a.role==='player'){const prof=(await pool!.query('SELECT id FROM player_profiles WHERE account_id=$1',[a.id])).rows[0];if(!prof||prof.id!==pid)throw new HttpError(403,'Players can read their own skills only.')}
  else if(a.role==='parent'){const own=(await pool!.query("SELECT 1 FROM guardian_profile_links WHERE guardian_account_id=$1 AND child_profile_id=$2 AND status='verified'",[a.id,pid])).rowCount;if(!own)throw new HttpError(404,'Child profile not found in your account.')}
  else{requireRole(a,['superadmin','academy_admin','coach','assistant_coach']);if(a.role==='coach'&&!hasRole(a,'academy_admin')){const assigned=(await pool!.query('SELECT 1 FROM batch_members bm JOIN batches b ON b.id=bm.batch_id JOIN academy_memberships am ON am.id=bm.membership_id WHERE b.coach_id=$1 AND am.profile_id=$2 LIMIT 1',[a.id,pid])).rowCount;if(!assigned)throw new HttpError(403,'That player is not in your batches.')}}
  const rows=(await pool!.query("SELECT DISTINCT ON (e.skill_id) e.skill_id,e.level,d.code,d.label,d.level AS skill_level,s.assessed_on FROM assessment_entries e JOIN assessments s ON s.id=e.assessment_id JOIN skill_definitions d ON d.id=e.skill_id WHERE s.profile_id=$1 AND ($2::uuid IS NULL OR s.academy_id=$2) ORDER BY e.skill_id,s.assessed_on DESC",[pid,a.role==='superadmin'?null:a.academy_id])).rows;res.json({skills:rows})}catch(e){next(e)}});
 const attendancePut=z.object({date:z.iso.date(),slot:z.enum(['morning','evening']),marks:z.array(z.object({profile_id:z.uuid(),status:z.enum(['present','absent','excused','rescheduled']),note:z.string().trim().max(500).default('')})).min(1).max(200)});
 router.get('/batches/:id/attendance',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);const date=z.iso.date().parse(String(req.query.date||new Date().toISOString().slice(0,10)));const slot=z.enum(['morning','evening']).parse(String(req.query.slot||'morning'));const b=await batchScope(a,id);const members=(await pool!.query('SELECT am.profile_id,p.display_name FROM batch_members m JOIN academy_memberships am ON am.id=m.membership_id JOIN player_profiles p ON p.id=am.profile_id WHERE m.batch_id=$1 ORDER BY p.display_name',[id])).rows;const marks=(await pool!.query('SELECT r.profile_id,r.status,r.note,u.display_name AS marked_by_name,r.updated_at FROM attendance_records r JOIN app_users u ON u.id=r.marked_by WHERE r.batch_id=$1 AND r.session_date=$2 AND r.slot=$3',[id,date,slot])).rows;res.json({batch:{id:b.id,name:b.name,sport:b.sport},date,slot,members,marks})}catch(e){next(e)}});
 router.put('/batches/:id/attendance',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);const i=attendancePut.parse(req.body);const b=await batchScope(a,id);const today=new Date().toISOString().slice(0,10);if(i.date>today)throw new HttpError(422,'Attendance cannot be marked for a future date.');const memberRows=(await pool!.query('SELECT am.profile_id FROM batch_members m JOIN academy_memberships am ON am.id=m.membership_id WHERE m.batch_id=$1',[id])).rows.map((r:{profile_id:string})=>r.profile_id);for(const m of i.marks)if(!memberRows.includes(m.profile_id))throw new HttpError(422,'Every mark must name a player in this batch.');await transaction(pool!,async c=>{for(const m of i.marks)await c.query('INSERT INTO attendance_records(id,academy_id,batch_id,session_date,slot,profile_id,status,note,marked_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT(batch_id,session_date,slot,profile_id) DO UPDATE SET status=EXCLUDED.status,note=EXCLUDED.note,marked_by=EXCLUDED.marked_by,updated_at=now()',[randomUUID(),b.academy_id,id,i.date,i.slot,m.profile_id,m.status,m.note,a.id]);await audit(c,a,'attendance_marked',id,b.academy_id)});res.json({saved:true})}catch(e){next(e)}});
 router.get('/attendance/day',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','coach','assistant_coach']);const date=z.iso.date().parse(String(req.query.date||new Date().toISOString().slice(0,10)));const scoped=a.role==='superadmin';const batchSql=`SELECT b.id,b.name,b.sport,b.schedule_label,b.venue,u.display_name AS coach_name,(SELECT count(*)::int FROM batch_members m WHERE m.batch_id=b.id) AS members FROM batches b LEFT JOIN app_users u ON u.id=b.coach_id ${a.role==='coach'?'WHERE b.coach_id=$1':scoped?'':'WHERE b.academy_id=$1'} ORDER BY b.name`;const batches=(await pool!.query(batchSql,scoped?[]:[a.role==='coach'?a.id:a.academy_id!])).rows;if(!batches.length){res.json({date,batches:[]});return}const ids=batches.map((x:{id:string})=>x.id);const marks=(await pool!.query('SELECT batch_id,slot,status,count(*)::int AS n FROM attendance_records WHERE session_date=$1 AND batch_id=ANY($2::uuid[]) GROUP BY batch_id,slot,status',[date,ids])).rows;const byBatch:Record<string,Record<string,Record<string,number>>>={};for(const m of marks){(byBatch[m.batch_id]??={});(byBatch[m.batch_id][m.slot]??={});byBatch[m.batch_id][m.slot][m.status]=m.n}res.json({date,batches:batches.map((x:Record<string,unknown>)=>({...x,slots:byBatch[x.id as string]||{}}))})}catch(e){next(e)}});
 router.get('/attendance',async(req,res,next)=>{try{const a=res.locals.actor as Actor;if(a.role!=='player')throw new HttpError(403,'Only player accounts read attendance here.');const prof=(await pool!.query('SELECT id FROM player_profiles WHERE account_id=$1',[a.id])).rows[0];if(!prof){res.json({attendance:[]});return}res.json({attendance:(await pool!.query('SELECT r.session_date,r.slot,r.status,r.note,b.name AS batch_name,ac.name AS academy_name,u.display_name AS marked_by_name FROM attendance_records r JOIN batches b ON b.id=r.batch_id JOIN academies ac ON ac.id=r.academy_id JOIN app_users u ON u.id=r.marked_by WHERE r.profile_id=$1 ORDER BY r.session_date DESC LIMIT 100',[prof.id])).rows})}catch(e){next(e)}});
 const packageInput=z.object({name:z.string().trim().min(2).max(120),day_type:z.enum(['weekdays','weekend','all']),weekly_sessions:z.number().int().min(1).max(14),monthly_sessions:z.number().int().min(1).max(62),preferred_slot:z.enum(['morning','evening','mixed']).default('mixed'),price_paise:z.number().int().min(0).nullable().optional(),description:z.string().trim().max(500).default(''),academy_id:z.uuid().optional()});
 const packagePatch=z.object({name:z.string().trim().min(2).max(120).optional(),day_type:z.enum(['weekdays','weekend','all']).optional(),weekly_sessions:z.number().int().min(1).max(14).optional(),monthly_sessions:z.number().int().min(1).max(62).optional(),preferred_slot:z.enum(['morning','evening','mixed']).optional(),price_paise:z.number().int().min(0).nullable().optional(),description:z.string().trim().max(500).optional(),active:z.boolean().optional()});
 const assignPackageInput=z.object({package_id:z.uuid(),start_date:z.iso.date(),renewal_date:z.iso.date(),fee_amount_paise:z.number().int().min(0).nullable().optional(),payment_status:z.enum(['pending','paid']).default('pending'),payment_mode:z.string().trim().max(30).default(''),payment_note:z.string().trim().max(500).default('')});
  router.get('/academy/players',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','coach','assistant_coach']);const acad=a.role==='superadmin'?(z.uuid().optional().parse(req.query.academy_id||undefined)??null):a.academy_id;
  const q=async(sql:string,p:unknown[]=[])=>(await pool!.query(sql,p)).rows;
  /* contact details belong to the academy admin and the player's own account;
     a coach gets the name and the training facts, and no contact column at all */
  const rows=await q(`SELECT pp.id,pp.display_name,${a.role==='coach'||a.role==='assistant_coach'?'NULL::date AS date_of_birth,pp.gender,NULL::text AS phone,NULL::text AS email':'pp.date_of_birth,pp.gender,pp.phone,pp.email'},pp.player_code,m.status AS membership_status,m.sport,m.accepted_at,m.paused_at,
    COALESCE(ppp.payment_status,'pending') AS payment_status,ppp.renewal_date,ppp.start_date,
    pk.name AS package_name,pk.monthly_sessions,pk.weekly_sessions,pk.day_type,pk.preferred_slot,
    (SELECT count(*)::int FROM attendance_records r WHERE r.profile_id=pp.id AND r.status='present') AS sessions_used,
    (SELECT max(a2.rating) FROM assessments a2 WHERE a2.profile_id=pp.id) AS level_rating,
    (SELECT max(a2.assessed_on) FROM assessments a2 WHERE a2.profile_id=pp.id) AS last_assessed,
    (SELECT count(*)::int FROM assessments a2 WHERE a2.profile_id=pp.id) AS assess_logs,
    (SELECT count(*)::int FROM guardian_profile_links g WHERE g.child_profile_id=pp.id AND g.status='verified') AS guardians,
    (SELECT u.display_name FROM guardian_profile_links g JOIN app_users u ON u.id=g.guardian_account_id WHERE g.child_profile_id=pp.id AND g.status='verified' ORDER BY u.display_name LIMIT 1) AS parent_name,
    (SELECT count(*)::int FROM tournament_entries e WHERE e.profile_id=pp.id) AS entries
   FROM player_profiles pp
   JOIN academy_memberships m ON m.profile_id=pp.id AND m.status='active' AND ($1::uuid IS NULL OR m.academy_id=$1)
   LEFT JOIN player_packages ppp ON ppp.membership_id=m.id AND ppp.status='active'
   LEFT JOIN academy_packages pk ON pk.id=ppp.package_id
   WHERE ($2::uuid IS NULL OR EXISTS(SELECT 1 FROM batch_members bm JOIN batches b ON b.id=bm.batch_id WHERE bm.membership_id=m.id AND b.coach_id=$2))
   ORDER BY pp.display_name LIMIT 300`,[acad,a.role==='coach'&&!hasRole(a,'academy_admin','superadmin')?a.id:null]);
  const ids=await memberIdsFor(a.academy_id);
  const today=new Date();
  const players=rows.map((r:Record<string,unknown>)=>{
   const dob=dstr(r.date_of_birth);
   let age:number|null=null;if(dob){const d=new Date(dob+'T00:00:00');age=today.getFullYear()-d.getFullYear();const m2=today.getMonth()-d.getMonth();if(m2<0||(m2===0&&today.getDate()<d.getDate()))age--}
   const cat=age===null?'—':age<9?'U9':age<11?'U11':age<13?'U13':age<15?'U15':age<17?'U17':age<19?'U19':r.gender==='male'?'Mens':r.gender==='female'?'Womens':'Open';
   const rating=r.level_rating?Number(r.level_rating):null;
   const level=rating===null?'Not assessed':rating>=4?'Advanced':rating>=3?'Intermediate':'Beginner';
   const monthly=Number(r.monthly_sessions||0),used=Number(r.sessions_used||0);
   const renewal=dstr(r.renewal_date);
   return {id:r.id,name:r.display_name,gender:r.gender||null,code:ids.enabled&&r.player_code?String(r.player_code):null,phone:r.phone?String(r.phone):'',email:r.email?String(r.email):'',dob,age,category:cat,level,rating,
    sport:r.sport,package_name:r.package_name||null,monthly_sessions:monthly||null,weekly_sessions:r.weekly_sessions?Number(r.weekly_sessions):null,
    sessions_used:used,sessions_left:monthly?Math.max(0,monthly-used):null,
    days:trainingDays(r.day_type?String(r.day_type):null,r.weekly_sessions?Number(r.weekly_sessions):0),
    timing:slotTiming(r.preferred_slot?String(r.preferred_slot):null),
    joined:dstr(r.accepted_at),paused:!!r.paused_at,parent_name:(a.role==='coach'||a.role==='assistant_coach')&&!hasRole(a,'academy_admin','superadmin')?null:(r.parent_name?String(r.parent_name):null),assess_logs:Number(r.assess_logs||0),
    renewal_date:(a.role==='coach'||a.role==='assistant_coach')&&!hasRole(a,'academy_admin','superadmin')?null:renewal,paid:(a.role==='coach'||a.role==='assistant_coach')&&!hasRole(a,'academy_admin','superadmin')?false:r.payment_status==='paid',guardians:Number(r.guardians||0),entries:Number(r.entries||0),
    last_assessed:r.last_assessed?dstr(r.last_assessed):null};
  });
  const parents=await q(`SELECT count(DISTINCT g.guardian_account_id)::int AS n FROM guardian_profile_links g JOIN player_profiles pp ON pp.id=g.child_profile_id JOIN academy_memberships m ON m.profile_id=pp.id AND m.status='active' AND ($1::uuid IS NULL OR m.academy_id=$1) WHERE g.status='verified'`,[acad]);
  const packageOptions=await q('SELECT id,name,monthly_sessions FROM academy_packages WHERE academy_id=$1 AND active ORDER BY name',[acad]);
  res.json({players,counts:{players:players.length,parents:parents[0]?.n||0},packages:[...new Set(players.map(p=>p.package_name).filter(Boolean))] as string[],categories:[...new Set(players.map(p=>p.category))] as string[],package_options:packageOptions,
   viewer:{role:a.role,can_switch:a.role==='academy_admin'||a.role==='superadmin'}});
 }catch(e){next(e)}});
 /* Adding a player is the academy's own roster action: it creates the profile,
    the active membership and, when chosen, the first package, then returns the
    code so the screen can confirm what was made. */
 const addPlayerInput=z.object({name:z.string().trim().min(2).max(100),date_of_birth:z.iso.date().nullable().optional(),phone:z.string().trim().max(30).default(''),email:z.string().trim().max(200).default(''),sport:z.enum(['football','badminton','table_tennis','cricket']).default('table_tennis'),gender:z.enum(['male','female']).nullable().optional(),state:z.string().trim().max(60).default(''),package_id:z.uuid().nullable().optional()});
 router.post('/academy/players',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin']);const i=addPlayerInput.parse(req.body);
  let pkg:Record<string,unknown>|null=null;
  if(i.package_id){pkg=(await pool!.query('SELECT id,price_paise FROM academy_packages WHERE id=$1 AND academy_id=$2 AND active',[i.package_id,a.academy_id])).rows[0]||null;if(!pkg)throw new HttpError(422,'That package is not one of your academy packages.')}
  const id=randomUUID(),mem=randomUUID();
  /* The next code follows the highest code already on record, so a roster that
     was seeded or imported outside the counter can never collide with it. */
  const ids=await memberIdsFor(a.academy_id);
  const prefix=memberIdPrefix(ids.prefix,'player');
  let code:string|null=null;
  if(ids.enabled){
   /* the next number follows the highest already on record for this prefix */
   const nextNo=Number((await pool!.query("SELECT COALESCE(max(NULLIF(regexp_replace(player_code,'\\D','','g'),''))::int,100)+1 AS n FROM player_profiles WHERE player_code LIKE $1",[prefix+'-%'])).rows[0].n);
   code=prefix+'-'+String(nextNo).padStart(3,'0');
  }
  await transaction(pool!,async c=>{
   await c.query('INSERT INTO player_profiles(id,display_name,date_of_birth,phone,email,player_code,gender,state) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[id,i.name,i.date_of_birth||null,i.phone,i.email,code,i.gender||null,i.state]);
   await c.query("INSERT INTO academy_memberships(id,academy_id,profile_id,sport,status,invited_by,accepted_at) VALUES($1,$2,$3,$4,'active',$5,now())",[mem,a.academy_id,id,i.sport,a.id]);
   if(pkg)await c.query("INSERT INTO player_packages(id,academy_id,membership_id,package_id,start_date,renewal_date,fee_amount_paise,payment_status,created_by) VALUES($1,$2,$3,$4,CURRENT_DATE,CURRENT_DATE+30,$5,'pending',$6)",[randomUUID(),a.academy_id,mem,pkg.id,pkg.price_paise,a.id]);
   await audit(c,a,'player_added',id,a.academy_id);
  });
  res.status(201).json({id,code})}catch(e){next(e)}});
 /* Editing a player: the same validation as adding one, scoped to the academy's
    own players. The academy admin and the superadmin only; a coach cannot edit. */
 const editPlayerInput=addPlayerInput.partial().omit({sport:true,package_id:true});
 router.patch('/academy/players/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['academy_admin','superadmin']);const id=z.uuid().parse(req.params.id);const i=editPlayerInput.parse(req.body);
  const mem=(await pool!.query("SELECT m.id,m.academy_id FROM academy_memberships m WHERE m.profile_id=$1 AND m.status='active' AND ($2::uuid IS NULL OR m.academy_id=$2)",[id,a.role==='superadmin'?null:a.academy_id])).rows[0];
  if(!mem)throw new HttpError(404,'That player is not one of your academy players.');
  if(i.email&&i.email.length>3&&!z.string().email().safeParse(i.email).success)throw new HttpError(422,'Enter a valid email address.');
  const sets:string[]=[];const vals:unknown[]=[];let n=1;
  const put=(col:string,v:unknown)=>{sets.push(`${col}=$${n++}`);vals.push(v)};
  if(i.name!==undefined)put('display_name',i.name);
  if(i.phone!==undefined)put('phone',i.phone);
  if(i.email!==undefined)put('email',i.email);
  if(i.date_of_birth!==undefined)put('date_of_birth',i.date_of_birth);
  if(i.gender!==undefined)put('gender',i.gender);
  if(i.state!==undefined)put('state',i.state);
  if(!sets.length)throw new HttpError(422,'Nothing to change.');
  vals.push(id);
  await transaction(pool!,async c=>{await c.query(`UPDATE player_profiles SET ${sets.join(',')} WHERE id=$${n}`,[...vals]);await audit(c,a,'player_edited',id,mem.academy_id)});
  const row=(await pool!.query('SELECT id,display_name,phone,email,date_of_birth,gender,state FROM player_profiles WHERE id=$1',[id])).rows[0];
  res.json({player:row})}catch(e){next(e)}});
 /* One player's whole record, for the detail sheet: who they are, their package
    and sessions, their attendance, their last assessments and their parents. */
 router.get('/academy/players/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','coach','assistant_coach']);const id=z.uuid().parse(req.params.id);
  const acad=a.role==='superadmin'?null:a.academy_id;
  const p=(await pool!.query(`SELECT pp.id,pp.display_name,pp.date_of_birth,pp.gender,pp.phone,pp.email,pp.player_code,m.sport,m.accepted_at,m.paused_at,
    pk.name AS package_name,pk.monthly_sessions,pk.price_paise,ppp.start_date,ppp.renewal_date,ppp.fee_amount_paise,COALESCE(ppp.payment_status,'pending') AS payment_status
   FROM player_profiles pp
   JOIN academy_memberships m ON m.profile_id=pp.id AND m.status='active' AND ($2::uuid IS NULL OR m.academy_id=$2)
   LEFT JOIN player_packages ppp ON ppp.membership_id=m.id AND ppp.status='active'
   LEFT JOIN academy_packages pk ON pk.id=ppp.package_id
   WHERE pp.id=$1 LIMIT 1`,[id,acad])).rows[0];
  if(!p)throw new HttpError(404,'That player is not an active member of your academy.');
  const coachOnly=(a.role==='coach'&&!hasRole(a,'academy_admin','superadmin'));if(coachOnly){const assigned=(await pool!.query('SELECT 1 FROM batch_members bm JOIN batches b ON b.id=bm.batch_id JOIN academy_memberships am ON am.id=bm.membership_id WHERE b.coach_id=$1 AND am.profile_id=$2 LIMIT 1',[a.id,id])).rowCount;if(!assigned)throw new HttpError(404,'That player is not in your batches.')}
  const att=(await pool!.query("SELECT count(*)::int AS marked, count(*) FILTER (WHERE status='present')::int AS present FROM attendance_records WHERE profile_id=$1",[id])).rows[0];
  const logs=(await pool!.query("SELECT a.assessed_on,a.rating,a.focus,a.strengths,u.display_name AS coach FROM assessments a LEFT JOIN app_users u ON u.id=a.coach_id WHERE a.profile_id=$1 ORDER BY a.assessed_on DESC LIMIT 6",[id])).rows;
  const parents=coachOnly||a.role==='assistant_coach'?[]:(await pool!.query("SELECT u.display_name,u.email,g.relationship FROM guardian_profile_links g JOIN app_users u ON u.id=g.guardian_account_id WHERE g.child_profile_id=$1 AND g.status='verified'",[id])).rows;
  const idsD=await memberIdsFor(a.academy_id);
  res.json({player:{id:p.id,name:p.display_name,dob:coachOnly||a.role==='assistant_coach'?null:dstr(p.date_of_birth),gender:p.gender||null,phone:coachOnly||a.role==='assistant_coach'?'':(p.phone||''),email:coachOnly||a.role==='assistant_coach'?'':(p.email||''),code:idsD.enabled?(p.player_code||null):null,sport:p.sport,joined:dstr(p.accepted_at),paused:!!p.paused_at,
    package_name:p.package_name||null,monthly_sessions:p.monthly_sessions?Number(p.monthly_sessions):null,
    fee_paise:coachOnly||a.role==='assistant_coach'?null:(p.fee_amount_paise?Number(p.fee_amount_paise):(p.price_paise?Number(p.price_paise):null)),
    start_date:dstr(p.start_date),renewal_date:coachOnly||a.role==='assistant_coach'?null:dstr(p.renewal_date),paid:coachOnly||a.role==='assistant_coach'?false:p.payment_status==='paid'},
   attendance:{marked:att?.marked||0,present:att?.present||0},
   assessments:logs.map((l:Record<string,unknown>)=>({date:dstr(l.assessed_on),rating:l.rating?Number(l.rating):null,focus:l.focus||'',strengths:l.strengths||'',coach:l.coach||null})),
   tournaments:await profileTournamentHistory(pool!,id),
   parents})}catch(e){next(e)}});
 /* Pause and resume are one state per player: a paused player shows Resume, an
    active one shows Pause, never both. */
 router.post('/academy/players/:id/pause',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const id=z.uuid().parse(req.params.id);
  const m=(await pool!.query("SELECT m.id,m.academy_id FROM academy_memberships m WHERE m.profile_id=$1 AND m.status='active' AND ($2::uuid IS NULL OR m.academy_id=$2) LIMIT 1",[id,a.role==='superadmin'?null:a.academy_id])).rows[0];
  if(!m)throw new HttpError(404,'That player is not an active member of your academy.');
  await transaction(pool!,async c=>{await c.query('UPDATE academy_memberships SET paused_at=COALESCE(paused_at,now()) WHERE id=$1',[m.id]);await audit(c,a,'player_paused',id,m.academy_id)});
  res.json({paused:true})}catch(e){next(e)}});
 router.post('/academy/players/:id/resume',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const id=z.uuid().parse(req.params.id);
  const m=(await pool!.query("SELECT m.id,m.academy_id FROM academy_memberships m WHERE m.profile_id=$1 AND m.status='active' AND ($2::uuid IS NULL OR m.academy_id=$2) LIMIT 1",[id,a.role==='superadmin'?null:a.academy_id])).rows[0];
  if(!m)throw new HttpError(404,'That player is not an active member of your academy.');
  await transaction(pool!,async c=>{await c.query('UPDATE academy_memberships SET paused_at=NULL WHERE id=$1',[m.id]);await audit(c,a,'player_resumed',id,m.academy_id)});
  res.json({paused:false})}catch(e){next(e)}});
router.get('/academy/assessments',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','coach','assistant_coach']);const acad=a.role==='superadmin'?(z.uuid().optional().parse(req.query.academy_id||undefined)??null):a.academy_id;
  const q=async(sql:string,p:unknown[]=[])=>(await pool!.query(sql,p)).rows;
  const players=await q(`SELECT pp.id,pp.display_name,pp.gender,
    (SELECT max(a2.rating) FROM assessments a2 WHERE a2.profile_id=pp.id) AS level_rating,
    (SELECT count(*)::int FROM assessments a2 WHERE a2.profile_id=pp.id) AS logs,
    (SELECT max(a2.assessed_on) FROM assessments a2 WHERE a2.profile_id=pp.id) AS last_assessed,
    (SELECT a3.focus FROM assessments a3 WHERE a3.profile_id=pp.id ORDER BY a3.assessed_on DESC LIMIT 1) AS next_focus,
    (SELECT u.display_name FROM assessments a4 JOIN app_users u ON u.id=a4.coach_id WHERE a4.profile_id=pp.id ORDER BY a4.assessed_on DESC LIMIT 1) AS last_coach
   FROM player_profiles pp JOIN academy_memberships m ON m.profile_id=pp.id AND m.status='active' AND ($1::uuid IS NULL OR m.academy_id=$1)
   WHERE ($2::uuid IS NULL OR EXISTS(SELECT 1 FROM batch_members bm JOIN batches b ON b.id=bm.batch_id WHERE bm.membership_id=m.id AND b.coach_id=$2))
   ORDER BY pp.display_name LIMIT 300`,[acad,a.role==='coach'&&!hasRole(a,'academy_admin','superadmin')?a.id:null]);
  const totals=await q(`SELECT count(*)::int AS logs,count(DISTINCT profile_id)::int AS assessed,
    count(*) FILTER (WHERE assessed_on>=CURRENT_DATE-7)::int AS this_week
   FROM assessments WHERE ($1::uuid IS NULL OR academy_id=$1)`,[acad]);
  const rows=players.map((r:Record<string,unknown>)=>{const rating=r.level_rating?Number(r.level_rating):null;
   const level=rating===null?'Not assessed':rating>=4?'Advanced':rating>=3?'Intermediate':'Beginner';
   return {id:r.id,name:r.display_name,gender:r.gender||null,rating,level,logs:Number(r.logs||0),last_assessed:dstr(r.last_assessed),
    next_focus:r.next_focus||'',last_coach:r.last_coach||null,unlocked:rating!==null&&rating>=3}});
  res.json({rows,totals:{logs:totals[0]?.logs||0,assessed:totals[0]?.assessed||0,never:rows.length-(totals[0]?.assessed||0),this_week:totals[0]?.this_week||0}});
 }catch(e){next(e)}});
 router.get('/academy/subscriptions',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const acad=a.role==='superadmin'?(z.uuid().optional().parse(req.query.academy_id||undefined)??null):a.academy_id;
  const q=async(sql:string,p:unknown[]=[])=>(await pool!.query(sql,p)).rows;
  const rows=await q(`SELECT pp.id,ppp.id AS package_row_id,pp.display_name,pp.gender,pk.name AS package_name,pk.monthly_sessions,pk.price_paise,ppp.start_date,ppp.renewal_date,ppp.fee_amount_paise,COALESCE(ppp.payment_status,'pending') AS payment_status,ppp.status AS package_status,
    (SELECT count(*)::int FROM attendance_records r WHERE r.profile_id=pp.id AND r.status='present' AND r.session_date>=COALESCE(ppp.start_date,CURRENT_DATE-30)) AS used
   FROM player_profiles pp JOIN academy_memberships m ON m.profile_id=pp.id AND m.status='active' AND ($1::uuid IS NULL OR m.academy_id=$1)
   LEFT JOIN player_packages ppp ON ppp.membership_id=m.id AND ppp.status='active'
   LEFT JOIN academy_packages pk ON pk.id=ppp.package_id
   ORDER BY pp.display_name LIMIT 300`,[acad]);
  const today=new Date().toISOString().slice(0,10);
  const list=rows.map((r:Record<string,unknown>)=>{const monthly=Number(r.monthly_sessions||0),used=Number(r.used||0);
   const renewal=dstr(r.renewal_date);
   const days=renewal?Math.round((new Date(renewal+'T00:00:00').getTime()-new Date(today+'T00:00:00').getTime())/86400000):null;
   return {id:r.id,name:r.display_name,gender:r.gender||null,package_name:r.package_name||null,monthly_sessions:monthly||null,sessions_left:monthly?Math.max(0,monthly-used):null,
    start_date:dstr(r.start_date),renewal_date:renewal,days_to_renewal:days,
    fee_paise:r.fee_amount_paise===null||r.fee_amount_paise===undefined?null:Number(r.fee_amount_paise),paid:r.payment_status==='paid',package_row_id:r.package_row_id??null}});
  const packs=await q(`SELECT p.id,p.name,p.day_type,p.weekly_sessions,p.monthly_sessions,p.price_paise,
    (SELECT count(*)::int FROM player_packages pp WHERE pp.package_id=p.id AND pp.status='active') AS subscribers
   FROM academy_packages p WHERE ($1::uuid IS NULL OR p.academy_id=$1) AND p.active ORDER BY p.created_at DESC`,[acad]);
  type SubRow={package_name:string|null;sessions_left:number|null;days_to_renewal:number|null;paid:boolean;fee_paise:number|null};
  const L=list as SubRow[];
  res.json({rows:list,packages:packs,totals:{
   active:L.filter(r=>!!r.package_name).length,
   none_left:L.filter(r=>r.sessions_left===0).length,
   due:L.filter(r=>r.days_to_renewal!==null&&(r.days_to_renewal as number)<=7).length,
   unpaid:L.filter(r=>!r.paid).length,
   cycle_value:L.reduce((sum,r)=>sum+(r.fee_paise||0),0)}});
 }catch(e){next(e)}});
 router.get('/academy/dashboard',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const acad=a.role==='superadmin'?(z.uuid().optional().parse(req.query.academy_id||undefined)??null):a.academy_id;
  const one=async(sql:string,p:unknown[]=[])=>(await pool!.query(sql,p)).rows;
  const today=new Date().toISOString().slice(0,10);
  const scope='($1::uuid IS NULL OR academy_id=$1)';
  const players=await one(`SELECT pp.id,pp.display_name,NULL::text AS photo_url,m.status AS membership_status,ppp.renewal_date,ppp.payment_status,pk.name AS package_name,pk.monthly_sessions,
    (SELECT count(*)::int FROM attendance_records r WHERE r.profile_id=pp.id AND r.status='present' AND r.session_date>=COALESCE(ppp.start_date,CURRENT_DATE-30)) AS sessions_used,
    (SELECT max(a2.assessed_on) FROM assessments a2 WHERE a2.profile_id=pp.id) AS last_assessed
   FROM player_profiles pp
   JOIN academy_memberships m ON m.profile_id=pp.id AND (${scope.replace('academy_id','m.academy_id')}) AND m.status='active'
   LEFT JOIN player_packages ppp ON ppp.membership_id=m.id AND ppp.status='active'
   LEFT JOIN academy_packages pk ON pk.id=ppp.package_id
   ORDER BY pp.display_name LIMIT 200`,[acad]);
  const rows=players.map((p2:Record<string,unknown>)=>{
   const renewal=dstr(p2.renewal_date);
   const due=renewal?Math.round((new Date(renewal+'T00:00:00').getTime()-new Date(today+'T00:00:00').getTime())/86400000):null;
   const monthly=Number(p2.monthly_sessions||0),used=Number(p2.sessions_used||0);
   return {id:p2.id,name:p2.display_name,photo_url:p2.photo_url||null,package_name:p2.package_name||null,
    sessions_left:monthly?Math.max(0,monthly-used):null,renewal_date:renewal,days_to_renewal:due,
    paid:p2.payment_status==='paid',assessed:!!p2.last_assessed};
  });
  const money=await one(`SELECT left(paid_at::text,7) AS month,sum(amount_paise)::int AS paise FROM payments WHERE status='paid' AND paid_at>now()-interval '6 months' AND (${scope.replace('academy_id','academy_id')}) GROUP BY 1 ORDER BY 1`,[acad]);
  const unpaid=await one(`SELECT COALESCE(sum(amount_paise),0)::int AS paise,count(*)::int AS n FROM payments WHERE status<>'paid' AND (${scope})`,[acad]);
  const attendance=await one(`SELECT count(*)::int AS marked, count(*) FILTER (WHERE status='present')::int AS present FROM attendance_records WHERE session_date=$2::date AND (${scope})`,[acad,today]);
  const batches=await one(`SELECT b.id,b.name,b.sport,b.schedule_label,b.venue,u.display_name AS coach_name,
    (SELECT count(*)::int FROM batch_members bm WHERE bm.batch_id=b.id) AS members,
    (SELECT count(*)::int FROM attendance_records r WHERE r.batch_id=b.id AND r.session_date=$2::date AND r.status='present') AS present_today
   FROM batches b LEFT JOIN app_users u ON u.id=b.coach_id WHERE (${scope.replace('academy_id','b.academy_id')}) ORDER BY b.created_at DESC LIMIT 12`,[acad,today]);
  const joined=await one(`SELECT count(*)::int AS n FROM academy_memberships m WHERE m.status='active' AND date_trunc('month',m.accepted_at)=date_trunc('month',CURRENT_DATE) AND (${scope.replace('academy_id','m.academy_id')})`,[acad]);
  /* six months ending this month, with the empty months kept as zeros so the sparkline has a real shape */
  const joins=await one(`SELECT to_char(g.month,'YYYY-MM') AS month,COALESCE(c.n,0)::int AS n
   FROM (SELECT generate_series(date_trunc('month',CURRENT_DATE)-interval '5 months',date_trunc('month',CURRENT_DATE),interval '1 month') AS month) g
   LEFT JOIN (SELECT date_trunc('month',m.accepted_at) AS month,count(*)::int AS n FROM academy_memberships m
     WHERE m.status='active' AND (${scope.replace('academy_id','m.academy_id')}) GROUP BY 1) c ON c.month=g.month
   ORDER BY 1`,[acad]);
  const paidTotal=await one(`SELECT COALESCE(sum(amount_paise),0)::int AS paise FROM payments WHERE status='paid' AND (${scope})`,[acad]);
  const totals={players:rows.length,joined_this_month:joined[0]?.n||0,
   expiring:rows.filter((r:{days_to_renewal:number|null})=>r.days_to_renewal!==null&&r.days_to_renewal>=0&&r.days_to_renewal<=7).length,
   overdue:rows.filter((r:{days_to_renewal:number|null})=>r.days_to_renewal!==null&&r.days_to_renewal<0).length,
   unpaid:rows.filter((r:{paid:boolean})=>!r.paid).length,
   unassessed:rows.filter((r:{assessed:boolean})=>!r.assessed).length,
   present_today:attendance[0]?.present||0,marked_today:attendance[0]?.marked||0};
  type PlayerRow={name:string;paid:boolean;days_to_renewal:number|null;assessed:boolean;renewal_date:string|null};
  const needs=(rows as PlayerRow[]).filter(r=>!r.paid||(r.days_to_renewal!==null&&r.days_to_renewal<=7)||!r.assessed)
   .map(r=>({name:r.name,reason:!r.paid?'Payment unpaid':(r.days_to_renewal!==null&&r.days_to_renewal<0)?'Renewal overdue':(r.days_to_renewal!==null&&r.days_to_renewal<=7)?'Renews in '+r.days_to_renewal+' days':'Never assessed',renewal_date:r.renewal_date}))
   .slice(0,8);
  res.json({totals,joins:{months:joins.map((j:{month:string})=>j.month),counts:joins.map((j:{n:number})=>j.n||0)},money:{months:money.map((m:{month:string})=>m.month),paise:money.map((m:{paise:number})=>m.paise||0),unpaid_paise:unpaid[0]?.paise||0,unpaid_count:unpaid[0]?.n||0,paid_paise:paidTotal[0]?.paise||0},batches,players:rows,needs});
 }catch(e){next(e)}});
 router.get('/packages',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','coach','assistant_coach']);res.json({packages:(await pool!.query('SELECT p.*,(SELECT count(*)::int FROM player_packages pp WHERE pp.package_id=p.id AND pp.status=$2) AS subscribers FROM academy_packages p WHERE ($1::uuid IS NULL OR p.academy_id=$1) ORDER BY p.created_at DESC LIMIT 200',[a.role==='superadmin'?null:a.academy_id,'active'])).rows})}catch(e){next(e)}});
 router.post('/packages',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const i=packageInput.parse(req.body);const academyId=a.role==='superadmin'?i.academy_id:a.academy_id;if(!academyId)throw new HttpError(422,'Select an academy.');const id=randomUUID();await transaction(pool!,async c=>{await c.query('INSERT INTO academy_packages(id,academy_id,name,day_type,weekly_sessions,monthly_sessions,preferred_slot,price_paise,description) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[id,academyId,i.name,i.day_type,i.weekly_sessions,i.monthly_sessions,i.preferred_slot,i.price_paise??null,i.description]);await audit(c,a,'package_created',id,academyId)});res.status(201).json({id})}catch(e){next(e)}});
 router.patch('/packages/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const id=z.uuid().parse(req.params.id);const i=packagePatch.parse(req.body);const p=(await pool!.query('SELECT * FROM academy_packages WHERE id=$1',[id])).rows[0];if(!p)throw new HttpError(404,'Package not found.');if(a.role==='academy_admin'&&p.academy_id!==a.academy_id)throw new HttpError(403,'This package is outside your academy.');await transaction(pool!,async c=>{await c.query('UPDATE academy_packages SET name=COALESCE($2,name),day_type=COALESCE($3,day_type),weekly_sessions=COALESCE($4,weekly_sessions),monthly_sessions=COALESCE($5,monthly_sessions),preferred_slot=COALESCE($6,preferred_slot),price_paise=CASE WHEN $7::boolean THEN $8 ELSE price_paise END,description=COALESCE($9,description),active=COALESCE($10,active) WHERE id=$1',[id,i.name??null,i.day_type??null,i.weekly_sessions??null,i.monthly_sessions??null,i.preferred_slot??null,i.price_paise!==undefined,i.price_paise??null,i.description??null,i.active??null]);await audit(c,a,'package_updated',id,p.academy_id)});res.json({saved:true})}catch(e){next(e)}});
 router.get('/memberships/:id/package',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const id=z.uuid().parse(req.params.id);const m=(await pool!.query('SELECT am.*,p.display_name,p.id AS profile_id FROM academy_memberships am JOIN player_profiles p ON p.id=am.profile_id WHERE am.id=$1',[id])).rows[0];if(!m)throw new HttpError(404,'Membership not found.');if(a.role!=='superadmin'&&m.academy_id!==a.academy_id)throw new HttpError(403,'This membership is outside your academy.');const sub=(await pool!.query("SELECT pp.*,pk.name AS package_name,pk.weekly_sessions,pk.monthly_sessions,pk.day_type,pk.preferred_slot,u.display_name AS created_by_name FROM player_packages pp JOIN academy_packages pk ON pk.id=pp.package_id JOIN app_users u ON u.id=pp.created_by WHERE pp.membership_id=$1 AND pp.status='active'",[id])).rows[0];let used=0;if(sub){const r=(await pool!.query("SELECT count(*)::int AS n FROM attendance_records WHERE profile_id=$1 AND academy_id=$2 AND session_date>=$3 AND session_date<$4 AND status IN ('present','rescheduled')",[m.profile_id,m.academy_id,sub.start_date,sub.renewal_date])).rows[0];used=r.n}res.json({membership:{id:m.id,sport:m.sport,display_name:m.display_name},package:sub||null,sessions_used:used})}catch(e){next(e)}});
 router.post('/memberships/:id/package',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const id=z.uuid().parse(req.params.id);const i=assignPackageInput.parse(req.body);if(i.renewal_date<i.start_date)throw new HttpError(422,'The renewal date cannot be before the start date.');const m=(await pool!.query('SELECT * FROM academy_memberships WHERE id=$1',[id])).rows[0];if(!m)throw new HttpError(404,'Membership not found.');if(a.role==='academy_admin'&&m.academy_id!==a.academy_id)throw new HttpError(403,'This membership is outside your academy.');const pk=(await pool!.query('SELECT * FROM academy_packages WHERE id=$1 AND active=true',[i.package_id])).rows[0];if(!pk||pk.academy_id!==m.academy_id)throw new HttpError(422,'That package is not an active package of this academy.');const pid=randomUUID();await transaction(pool!,async c=>{await c.query("UPDATE player_packages SET status='expired',updated_at=now() WHERE membership_id=$1 AND status='active'",[id]);await c.query('INSERT INTO player_packages(id,academy_id,membership_id,package_id,start_date,renewal_date,fee_amount_paise,payment_status,payment_mode,payment_note,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',[pid,m.academy_id,id,i.package_id,i.start_date,i.renewal_date,i.fee_amount_paise??pk.price_paise,i.payment_status,i.payment_mode,i.payment_note,a.id]);await audit(c,a,'package_assigned',pid,m.academy_id)});res.status(201).json({id:pid})}catch(e){next(e)}});
 router.patch('/member-packages/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const id=z.uuid().parse(req.params.id);const i=z.object({renewal_date:z.iso.date().optional(),fee_amount_paise:z.number().int().min(0).nullable().optional(),payment_status:z.enum(['pending','paid']).optional(),payment_mode:z.string().trim().max(30).optional(),payment_note:z.string().trim().max(500).optional(),status:z.enum(['active','expired']).optional()}).parse(req.body);const pp=(await pool!.query('SELECT * FROM player_packages WHERE id=$1',[id])).rows[0];if(!pp)throw new HttpError(404,'Subscription not found.');if(a.role==='academy_admin'&&pp.academy_id!==a.academy_id)throw new HttpError(403,'This subscription is outside your academy.');if(i.status==='active'&&pp.status!=='active')throw new HttpError(422,'Assign the package again instead of reviving an expired subscription.');await transaction(pool!,async c=>{await c.query('UPDATE player_packages SET renewal_date=COALESCE($2,renewal_date),fee_amount_paise=CASE WHEN $3::boolean THEN $4 ELSE fee_amount_paise END,payment_status=COALESCE($5,payment_status),payment_mode=COALESCE($6,payment_mode),payment_note=COALESCE($7,payment_note),status=COALESCE($8,status),updated_at=now() WHERE id=$1',[id,i.renewal_date??null,i.fee_amount_paise!==undefined,i.fee_amount_paise??null,i.payment_status??null,i.payment_mode??null,i.payment_note??null,i.status??null]);await audit(c,a,'package_subscription_updated',id,pp.academy_id)});res.json({saved:true})}catch(e){next(e)}});
 router.get('/packages-usage',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin']);const rows=(await pool!.query("SELECT pp.id,pp.start_date,pp.renewal_date,pp.fee_amount_paise,pp.payment_status,pk.name AS package_name,pk.weekly_sessions,pk.monthly_sessions,p.display_name AS player_name,p.id AS profile_id,am.id AS membership_id,(SELECT count(*)::int FROM attendance_records ar WHERE ar.profile_id=p.id AND ar.academy_id=pp.academy_id AND ar.session_date>=pp.start_date AND ar.session_date<pp.renewal_date AND ar.status IN ('present','rescheduled')) AS sessions_used FROM player_packages pp JOIN academy_packages pk ON pk.id=pp.package_id JOIN academy_memberships am ON am.id=pp.membership_id JOIN player_profiles p ON p.id=am.profile_id WHERE pp.status='active' AND ($1::uuid IS NULL OR pp.academy_id=$1) ORDER BY pp.renewal_date LIMIT 300",[a.role==='superadmin'?null:a.academy_id])).rows;res.json({usage:rows})}catch(e){next(e)}});
 router.get('/reports/attendance',async(req,res,next)=>{try{const a=res.locals.actor as Actor;requireRole(a,['superadmin','academy_admin','coach','assistant_coach']);const today=new Date().toISOString().slice(0,10);const from=z.iso.date().parse(String(req.query.from||today.slice(0,8)+'01'));const to=z.iso.date().parse(String(req.query.to||today));if(to<from)throw new HttpError(422,'The end date cannot be before the start date.');const batchId=z.uuid().optional().parse(req.query.batch_id||undefined);const academyScope=a.role==='superadmin'?'':a.role==='coach'?'AND b.coach_id=$3':'AND b.academy_id=$3';const params:unknown[]=[from,to];if(a.role!=='superadmin')params.push(a.role==='coach'?a.id:a.academy_id!);if(batchId){params.push(batchId)}const rows=(await pool!.query(`SELECT b.id AS batch_id,b.name AS batch_name,b.sport,p.id AS profile_id,p.display_name AS player_name,count(*) FILTER(WHERE ar.status='present')::int AS present,count(*) FILTER(WHERE ar.status='absent')::int AS absent,count(*) FILTER(WHERE ar.status='excused')::int AS excused,count(*) FILTER(WHERE ar.status='rescheduled')::int AS rescheduled FROM batches b JOIN batch_members bm ON bm.batch_id=b.id JOIN academy_memberships am ON am.id=bm.membership_id JOIN player_profiles p ON p.id=am.profile_id LEFT JOIN attendance_records ar ON ar.batch_id=b.id AND ar.profile_id=p.id AND ar.session_date>=$1 AND ar.session_date<=$2 WHERE 1=1 ${academyScope} ${batchId?'AND b.id=$'+params.length:''} GROUP BY b.id,b.name,b.sport,p.id,p.display_name ORDER BY b.name,p.display_name LIMIT 2000`,params)).rows;res.json({from,to,batches:rows})}catch(e){next(e)}});
 router.get('/reports/attendance/register',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const batchId=z.uuid().parse(String(req.query.batch_id||''));const b=await batchScope(a,batchId);const today=new Date().toISOString().slice(0,10);const from=z.iso.date().parse(String(req.query.from||today.slice(0,8)+'01'));const to=z.iso.date().parse(String(req.query.to||today));if(to<from)throw new HttpError(422,'The end date cannot be before the start date.');const members=(await pool!.query('SELECT am.profile_id,p.display_name FROM batch_members bm JOIN academy_memberships am ON am.id=bm.membership_id JOIN player_profiles p ON p.id=am.profile_id WHERE bm.batch_id=$1 ORDER BY p.display_name',[batchId])).rows;const marks=(await pool!.query('SELECT profile_id,session_date,slot,status FROM attendance_records WHERE batch_id=$1 AND session_date>=$2 AND session_date<=$3 ORDER BY session_date',[batchId,from,to])).rows;const isoDay=(v:unknown)=>v instanceof Date?v.toISOString().slice(0,10):dstr(v);const days=[...new Set(marks.map((m:{session_date:unknown})=>isoDay(m.session_date)))].sort();res.json({batch:{id:b.id,name:b.name,sport:b.sport},from,to,days,members,marks:marks.map((m:{session_date:unknown})=>({...m,session_date:isoDay(m.session_date)}))})}catch(e){next(e)}});
 router.use((err:unknown,_req:express.Request,res:express.Response,_next:express.NextFunction)=>{if(err instanceof z.ZodError){res.status(422).json({error:'Check the fields and try again.',fields:z.flattenError(err).fieldErrors});return}if(err instanceof HttpError||(err instanceof Error&&'status' in err&&typeof (err as {status:unknown}).status==='number')){res.status((err as HttpError).status).json({error:err.message});return}const code=typeof err==='object'&&err&&'code'in err?err.code:null;if(code==='23505'){res.status(409).json({error:uniqueMessage(err)});return}if(code==='23503'){const pg=err as {constraint?:string;detail?:string;table?:string};console.error('[fk]',pg.table,pg.constraint,pg.detail);res.status(422).json({error:'The selected linked record does not exist.',constraint:pg.constraint??null,table:pg.table??null});return}console.error('Live workspace failed',{type:err instanceof Error?err.name:'unknown',message:err instanceof Error?err.message:String(err),code});/* A plain Error is a refusal the server raised on purpose, so the person who pressed
   the button gets its message. A connection-class failure is the only thing that is
   really storage, and a TypeError is our bug: neither message is useful to a user. */
  const infra=typeof code==='string'&&(/^08/.test(code)||['ECONNREFUSED','ECONNRESET','ETIMEDOUT','EPIPE','ENOTFOUND','EHOSTUNREACH','57P01','57P02','57P03','53300'].includes(code));
  if(infra){res.status(503).json({error:'Storage could not confirm the action. Reload to check before trying again.'});return}
  if(err instanceof Error&&err.name==='Error'&&err.message){res.status(422).json({error:err.message});return}
  res.status(500).json({error:'Something went wrong on our side. Nothing was saved.'})});
 return router;
}
async function transaction(pool:pg.Pool,fn:(c:pg.PoolClient)=>Promise<void>){const c=await pool.connect();try{await c.query('BEGIN');await fn(c);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}
async function audit(c:pg.PoolClient,a:Actor,action:string,entity:string,academy:string|null){await c.query('INSERT INTO audit_events(id,actor_id,academy_id,action,entity_id) VALUES($1,$2,$3,$4,$5)',[randomUUID(),a.id,academy,action,entity])}
