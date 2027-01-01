import express from 'express';
import {z} from 'zod';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import type pg from 'pg';
import type {Actor} from './live.js';
import {notify} from './notifications.js';

class AccessError extends Error{constructor(public status:number,message:string){super(message)}}
const digest=(t:string)=>createHash('sha256').update(t).digest('hex');
type Deps={audit:(c:pg.PoolClient,a:Actor,action:string,entity:string,academy:string|null)=>Promise<void>};

export function accessRouter(pool:pg.Pool,deps:Deps){
 const router=express.Router();
 const has=(a:Actor,...r:string[])=>[a.role,...(a.additional_roles||[])].some(x=>r.includes(x));
 const require=(a:Actor,...r:string[])=>{if(!has(a,...r))throw new AccessError(403,'This role cannot perform that action.')};
 const tx=async(fn:(c:pg.PoolClient)=>Promise<void>)=>{const c=await pool.connect();try{await c.query('BEGIN');await fn(c);await c.query('COMMIT')}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}};

 const announcementInput=z.object({title:z.string().trim().min(2).max(140),body:z.string().trim().max(4000).default(''),audience:z.enum(['academy','players','parents','coaches']).default('academy'),academy_id:z.uuid().optional()});
 router.get('/announcements',async(req,res,next)=>{try{const a=res.locals.actor as Actor;let rows;
  if(a.role==='superadmin'){const acad=z.uuid().optional().parse(req.query.academy_id||undefined)??null;rows=(await pool.query('SELECT n.*,ac.name AS academy_name,u.display_name AS author_name FROM academy_announcements n JOIN academies ac ON ac.id=n.academy_id JOIN app_users u ON u.id=n.author_id WHERE ($1::uuid IS NULL OR n.academy_id=$1) ORDER BY n.created_at DESC LIMIT 100',[acad])).rows}
  else if(has(a,'academy_admin','coach','assistant_coach','family')){rows=(await pool.query('SELECT n.*,ac.name AS academy_name,u.display_name AS author_name FROM academy_announcements n JOIN academies ac ON ac.id=n.academy_id JOIN app_users u ON u.id=n.author_id WHERE n.academy_id=$1 ORDER BY n.created_at DESC LIMIT 100',[a.academy_id])).rows}
  else if(a.role==='player'){rows=(await pool.query("SELECT n.*,ac.name AS academy_name,u.display_name AS author_name FROM academy_announcements n JOIN academies ac ON ac.id=n.academy_id JOIN app_users u ON u.id=n.author_id JOIN academy_memberships m ON m.academy_id=n.academy_id AND m.status='active' JOIN player_profiles pp ON pp.id=m.profile_id WHERE pp.account_id=$1 AND n.audience IN ('academy','players') ORDER BY n.created_at DESC LIMIT 100",[a.id])).rows}
  else if(a.role==='parent'){rows=(await pool.query("SELECT DISTINCT n.*,ac.name AS academy_name,u.display_name AS author_name FROM academy_announcements n JOIN academies ac ON ac.id=n.academy_id JOIN app_users u ON u.id=n.author_id JOIN academy_memberships m ON m.academy_id=n.academy_id AND m.status='active' JOIN guardian_profile_links g ON g.child_profile_id=m.profile_id AND g.status='verified' WHERE g.guardian_account_id=$1 AND n.audience IN ('academy','parents','players') ORDER BY n.created_at DESC LIMIT 100",[a.id])).rows}
  else throw new AccessError(403,'Announcements are for academy members.');
  res.json({announcements:rows})}catch(e){next(e)}});
 router.post('/announcements',async(req,res,next)=>{try{const a=res.locals.actor as Actor;require(a,'superadmin','academy_admin','coach');const i=announcementInput.parse(req.body);const acad=a.role==='superadmin'?i.academy_id:a.academy_id;if(!acad)throw new AccessError(422,'Select an academy.');const id=randomUUID();await tx(async c=>{await c.query('INSERT INTO academy_announcements(id,academy_id,author_id,title,body,audience) VALUES($1,$2,$3,$4,$5,$6)',[id,acad,a.id,i.title,i.body,i.audience]);await deps.audit(c,a,'announcement_created',id,acad)});res.status(201).json({id})}catch(e){next(e)}});
 const loadAnnouncement=async(a:Actor,id:string)=>{const n=(await pool.query('SELECT * FROM academy_announcements WHERE id=$1',[id])).rows[0];if(!n)throw new AccessError(404,'Announcement not found.');if(a.role!=='superadmin'&&n.academy_id!==a.academy_id)throw new AccessError(403,'That announcement is outside your academy.');if(a.role==='coach'&&n.author_id!==a.id&&!has(a,'academy_admin'))throw new AccessError(403,'Coaches manage their own announcements only.');return n};
 router.patch('/announcements/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;require(a,'superadmin','academy_admin','coach');const id=z.uuid().parse(req.params.id);const i=announcementInput.partial().parse(req.body);const n=await loadAnnouncement(a,id);await tx(async c=>{await c.query('UPDATE academy_announcements SET title=COALESCE($2,title),body=COALESCE($3,body),audience=COALESCE($4,audience),updated_at=now() WHERE id=$1',[id,i.title??null,i.body??null,i.audience??null]);await deps.audit(c,a,'announcement_updated',id,n.academy_id)});res.json({saved:true})}catch(e){next(e)}});
 router.delete('/announcements/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;require(a,'superadmin','academy_admin','coach');const id=z.uuid().parse(req.params.id);const n=await loadAnnouncement(a,id);await tx(async c=>{await c.query('DELETE FROM academy_announcements WHERE id=$1',[id]);await deps.audit(c,a,'announcement_deleted',id,n.academy_id)});res.json({deleted:true})}catch(e){next(e)}});

 const noteInput=z.object({profile_id:z.uuid(),strengths:z.string().trim().max(2000).default(''),weaknesses:z.string().trim().max(2000).default(''),opponent_strengths:z.string().trim().max(2000).default(''),opponent_weaknesses:z.string().trim().max(2000).default('')});
 const noteAccess=async(a:Actor,matchId:string,profileId:string)=>{
  const m=(await pool.query('SELECT tm.*,t.academy_id,t.name AS tournament_name FROM tournament_matches tm JOIN tournament_draws d ON d.id=tm.draw_id JOIN tournaments t ON t.id=d.tournament_id WHERE tm.id=$1',[matchId])).rows[0];
  if(!m)throw new AccessError(404,'Match not found.');
  if(m.player_a!==profileId&&m.player_b!==profileId)throw new AccessError(422,'That player is not in this match.');
  if(a.role==='player'){const prof=(await pool.query('SELECT id FROM player_profiles WHERE account_id=$1',[a.id])).rows[0];if(!prof||prof.id!==profileId)throw new AccessError(403,'Private notes are for the player, parent and coach only.');return m}
  if(a.role==='parent'){const own=(await pool.query("SELECT 1 FROM guardian_profile_links WHERE guardian_account_id=$1 AND child_profile_id=$2 AND status='verified'",[a.id,profileId])).rowCount;if(!own)throw new AccessError(404,'Child profile not found in your account.');return m}
  if(has(a,'coach','assistant_coach')&&a.role!=='academy_admin'){
   const assigned=a.role==='assistant_coach'
    ?(await pool.query("SELECT 1 FROM academy_memberships WHERE profile_id=$1 AND academy_id=$2 AND status='active' LIMIT 1",[profileId,a.academy_id])).rowCount
    :(await pool.query('SELECT 1 FROM batch_members bm JOIN batches b ON b.id=bm.batch_id JOIN academy_memberships am ON am.id=bm.membership_id WHERE b.coach_id=$1 AND am.profile_id=$2 LIMIT 1',[a.id,profileId])).rowCount;
   if(!assigned)throw new AccessError(403,'Private notes are for the player, parent and their coach only.');return m}
  throw new AccessError(403,'Private notes are for the player, parent and coach only.')};
 router.get('/matches/:id/notes',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);const profileId=z.uuid().parse(req.query.profile_id);await noteAccess(a,id,profileId);const rows=(await pool.query('SELECT n.*,u.display_name AS author_name,u.role AS author_role FROM match_private_notes n JOIN app_users u ON u.id=n.author_id WHERE n.match_id=$1 AND n.profile_id=$2 ORDER BY n.updated_at DESC',[id,profileId])).rows;res.json({notes:rows})}catch(e){next(e)}});
 router.post('/matches/:id/notes',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);const i=noteInput.parse(req.body);const m=await noteAccess(a,id,i.profile_id);const row=(await pool.query('INSERT INTO match_private_notes(id,match_id,profile_id,author_id,strengths,weaknesses,opponent_strengths,opponent_weaknesses) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(match_id,profile_id,author_id) DO UPDATE SET strengths=EXCLUDED.strengths,weaknesses=EXCLUDED.weaknesses,opponent_strengths=EXCLUDED.opponent_strengths,opponent_weaknesses=EXCLUDED.opponent_weaknesses,updated_at=now() RETURNING id',[randomUUID(),id,i.profile_id,a.id,i.strengths,i.weaknesses,i.opponent_strengths,i.opponent_weaknesses])).rows[0];await tx(async c=>{await deps.audit(c,a,'match_note_saved',row.id,m.academy_id)});res.status(201).json({id:row.id})}catch(e){next(e)}});
 router.patch('/match-notes/:id',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);const i=noteInput.partial().omit({profile_id:true}).parse(req.body);const n=(await pool.query('SELECT * FROM match_private_notes WHERE id=$1',[id])).rows[0];if(!n)throw new AccessError(404,'Note not found.');if(n.author_id!==a.id)throw new AccessError(403,'Only the author edits a private note.');await noteAccess(a,n.match_id,n.profile_id);await pool.query('UPDATE match_private_notes SET strengths=COALESCE($2,strengths),weaknesses=COALESCE($3,weaknesses),opponent_strengths=COALESCE($4,opponent_strengths),opponent_weaknesses=COALESCE($5,opponent_weaknesses),updated_at=now() WHERE id=$1',[id,i.strengths??null,i.weaknesses??null,i.opponent_strengths??null,i.opponent_weaknesses??null]);res.json({saved:true})}catch(e){next(e)}});

 router.get('/console/audit',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;require(a,'superadmin');const rows=(await pool.query('SELECT e.id,e.action,e.entity_id,e.academy_id,e.created_at,u.display_name AS actor_name,u.email AS actor_email,ac.name AS academy_name FROM audit_events e JOIN app_users u ON u.id=e.actor_id LEFT JOIN academies ac ON ac.id=e.academy_id ORDER BY e.created_at DESC LIMIT 200')).rows;res.json({events:rows})}catch(e){next(e)}});
 router.post('/console/users/:id/support-view',async(req,res,next)=>{try{const a=res.locals.actor as Actor;require(a,'superadmin');const id=z.uuid().parse(req.params.id);const i=z.object({reason:z.string().trim().min(3).max(300)}).parse(req.body);const target=(await pool.query('SELECT id,email,role,academy_id,active FROM app_users WHERE id=$1',[id])).rows[0];if(!target||!target.active)throw new AccessError(404,'Active account not found.');if(target.role==='superadmin')throw new AccessError(403,'Support view is for other accounts.');const current=req.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith('accadon_session='))?.split('=')[1];if(!current)throw new AccessError(401,'Sign in again.');const token=randomBytes(32).toString('base64url');await tx(async c=>{await c.query("INSERT INTO app_sessions(token_hash,user_id,expires_at,impersonator_id) VALUES($1,$2,now()+interval '2 hours',$3)",[digest(token),target.id,a.id]);await deps.audit(c,a,'support_view_started',target.id,target.academy_id)});const secure=process.env.NODE_ENV==='production'?'; Secure':'';res.setHeader('Set-Cookie',[`accadon_impersonator=${current}; HttpOnly; SameSite=Lax; Path=/; Max-Age=7200${secure}`,`accadon_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=7200${secure}`]);res.json({support_view:true,as:target.email,reason:i.reason,expires_in_minutes:120})}catch(e){next(e)}});

 /* Organiser invite by email: an existing player/parent account is linked to
    its real profile, never duplicated. No Gmail login is forced. */
 router.post('/tournaments/:id/invite-entry',async(req,res,next)=>{try{const a=res.locals.actor as Actor;require(a,'superadmin','academy_admin','organizer');
  const tid=z.uuid().parse(req.params.id);
  const i=z.object({email:z.string().trim().email().max(200),category_id:z.uuid().optional(),profile_id:z.uuid().optional()}).parse(req.body);
  const t=(await pool.query('SELECT id,academy_id,owner_id,status,name,auto_accept FROM tournaments WHERE id=$1',[tid])).rows[0];
  if(!t)throw new AccessError(404,'Tournament not found.');
  if(a.role==='organizer'&&t.owner_id!==a.id)throw new AccessError(403,'This is not your event.');
  if(a.role==='academy_admin'&&t.academy_id!==a.academy_id)throw new AccessError(403,'This is not your academy event.');
  if(['archived','cancelled','completed'].includes(t.status))throw new AccessError(409,'This event is closed.');
  const user=(await pool.query('SELECT id,display_name,role FROM app_users WHERE lower(email)=lower($1) AND active=true',[i.email])).rows[0];
  if(!user)throw new AccessError(404,'No Accadon account uses that email. Share the public link so they can join, or add them as a walk-in.');
  let profileId:string|null=null;
  if(user.role==='player'||user.role==='family'){profileId=(await pool.query('SELECT id FROM player_profiles WHERE account_id=$1',[user.id])).rows[0]?.id||null}
  if(user.role==='parent'||user.role==='family'){
   const kids=(await pool.query("SELECT pp.id,pp.display_name FROM guardian_profile_links g JOIN player_profiles pp ON pp.id=g.child_profile_id WHERE g.guardian_account_id=$1 AND g.status='verified'",[user.id])).rows;
   if(i.profile_id){if(!kids.some((k:{id:string})=>k.id===i.profile_id))throw new AccessError(422,'That child is not linked to this parent account.');profileId=i.profile_id}
   else if(kids.length===1)profileId=kids[0].id;
   else if(kids.length>1){res.status(422).json({error:'This parent has more than one child. Choose which child to enter.',children:kids});return}
  }
  if(!profileId)throw new AccessError(422,'That account has no player profile to enter yet.');
  let categoryId:string|null=i.category_id||null,waitlisted=false;
  if(categoryId){const cat=(await pool.query('SELECT id,max_entries FROM tournament_categories WHERE id=$1 AND tournament_id=$2',[categoryId,tid])).rows[0];if(!cat)throw new AccessError(404,'That category does not belong to this event.');
   if(cat.max_entries!==null){const taken=(await pool.query("SELECT count(*)::int AS n FROM tournament_entries WHERE category_id=$1 AND status IN('submitted','accepted')",[cat.id])).rows[0].n;if(taken>=cat.max_entries)waitlisted=true}}
  const dup=(await pool.query("SELECT 1 FROM tournament_entries WHERE tournament_id=$1 AND profile_id=$2 AND category_id IS NOT DISTINCT FROM $3 AND status NOT IN('withdrawn','rejected')",[tid,profileId,categoryId])).rowCount;
  if(dup)throw new AccessError(409,'That player is already entered in this category. No duplicate was created.');
  const entry=(await pool.query("INSERT INTO tournament_entries(id,tournament_id,player_id,profile_id,category_id,status,entry_source) VALUES($1,$2,$3,$4,$5,$6,'invite') RETURNING id,status",[randomUUID(),tid,user.id,profileId,categoryId,waitlisted?'waitlisted':(t.auto_accept?'accepted':'submitted')])).rows[0];
  await tx(async c=>{await deps.audit(c,a,'entry_invited_by_email',entry.id,t.academy_id)});
  res.status(201).json({entry_id:entry.id,status:entry.status,profile_id:profileId,linked_account:user.display_name,role:user.role});
 }catch(e){next(e)}});

 /* Umpire starts a match: table is now occupied. Everyone who needs to know
    is notified in-app (push/WhatsApp are not configured). */
 router.post('/matches/:id/start',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);
  const i=z.object({toss_winner_side:z.enum(['a','b']),side_a:z.enum(['left','right']),first_server_side:z.enum(['a','b'])}).parse(req.body);
  const m=(await pool.query('SELECT m.*,t.id AS tournament_id,t.name AS tournament_name,t.academy_id,t.owner_id FROM tournament_matches m JOIN tournament_draws d ON d.id=m.draw_id JOIN tournaments t ON t.id=d.tournament_id WHERE m.id=$1',[id])).rows[0];
  if(!m)throw new AccessError(404,'Match not found.');
  const manager=a.role==='superadmin'||(a.role==='academy_admin'&&m.academy_id===a.academy_id)||(a.role==='organizer'&&m.owner_id===a.id);
  const staff=(await pool.query(`SELECT 1 FROM tournament_staff s LEFT JOIN venue_courts vc ON vc.id=s.court_id WHERE s.tournament_id=$1 AND s.user_id=$2 AND (s.role='co_organiser' OR (s.role='umpire' AND (s.court_id IS NULL OR vc.name=$3))) LIMIT 1`,[m.tournament_id,a.id,m.court||''])).rowCount;
  if(!manager&&!staff)throw new AccessError(403,'Only the assigned umpire or organiser can start this match.');
  if(!m.player_a||!m.player_b)throw new AccessError(422,'Both players must be known before the toss.');
  if(m.status==='completed')throw new AccessError(409,'This match is already over.');
  await pool.query('UPDATE tournament_matches SET toss_winner_id=$2,side_a=$3,first_server_id=$4,started_at=COALESCE(started_at,now()),updated_at=now() WHERE id=$1',[id,i.toss_winner_side==='a'?m.player_a:m.player_b,i.side_a,i.first_server_side==='a'?m.player_a:m.player_b]);
  const names=(await pool.query('SELECT id,display_name FROM player_profiles WHERE id=ANY($1::uuid[])',[[m.player_a,m.player_b]])).rows;
  const nm=Object.fromEntries(names.map((r:{id:string;display_name:string})=>[r.id,r.display_name]));
  const body=`${nm[m.player_a]} vs ${nm[m.player_b]} has started${m.court?` on ${m.court}`:''} in ${m.tournament_name}. Table occupied.`;
  const targets=new Set<string>([m.owner_id].filter(Boolean));
  for(const r of (await pool.query('SELECT account_id FROM player_profiles WHERE id=ANY($1::uuid[]) AND account_id IS NOT NULL',[[m.player_a,m.player_b]])).rows)targets.add(r.account_id);
  for(const r of (await pool.query("SELECT guardian_account_id AS id FROM guardian_profile_links WHERE child_profile_id=ANY($1::uuid[]) AND status='verified'",[[m.player_a,m.player_b]])).rows)targets.add(r.id);
  for(const r of (await pool.query('SELECT DISTINCT b.coach_id AS id FROM batch_members bm JOIN batches b ON b.id=bm.batch_id JOIN academy_memberships am ON am.id=bm.membership_id WHERE am.profile_id=ANY($1::uuid[]) AND b.coach_id IS NOT NULL',[[m.player_a,m.player_b]])).rows)targets.add(r.id);
  for(const r of (await pool.query("SELECT user_id AS id FROM tournament_staff WHERE tournament_id=$1 AND role='umpire'",[m.tournament_id])).rows)targets.add(r.id);
  targets.delete(a.id);
  for(const t of targets)await notify(pool,t,{kind:'match_started',title:'Table occupied: match started',body,link:'#/live-preview?tab=tournaments',academyId:m.academy_id,eventAt:new Date()}).catch(()=>{});
  res.json({started:true,table:m.court||null});
 }catch(e){next(e)}});
 return router;
}
