import express from 'express';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import type pg from 'pg';
import type {Actor} from './live.js';

export type Notice={kind:string;title:string;body:string;link?:string|null;academyId?:string|null;actorName?:string|null;subject?:string|null;eventAt?:Date|string|null};

// Best-effort delivery: the in-app notification is the record of truth; email is queued
// and only attempted when Brevo (free tier) env is configured. Nothing ever pretends to send.
let columnsReady:Promise<void>|null=null;
/* Migration 062 added actor_name/subject/event_at, but the Vercel deployment
   never runs db:migrate, so production can lack them: unread-count worked
   while the list 500'd. Ensure the columns once per process, idempotently. */
export function ensureNotificationColumns(pool:pg.Pool):Promise<void>{
 if(!columnsReady)columnsReady=(async()=>{
  await pool.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS actor_name text');
  await pool.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS subject text');
  await pool.query('ALTER TABLE notifications ADD COLUMN IF NOT EXISTS event_at timestamptz');
 })().catch(e=>{columnsReady=null;throw e});
 return columnsReady;
}
export async function notify(pool:pg.Pool,accountId:string,n:Notice):Promise<void>{
 await ensureNotificationColumns(pool);
 const id=randomUUID();
 await pool.query('INSERT INTO notifications(id,account_id,academy_id,kind,title,body,link,actor_name,subject,event_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[id,accountId,n.academyId||null,n.kind,n.title,n.body,n.link||null,n.actorName||null,n.subject||null,n.eventAt||null]);
 const pref=(await pool.query('SELECT email_enabled FROM notification_prefs WHERE account_id=$1',[accountId])).rows[0];
 if(pref&&pref.email_enabled===false)return;
 const to=(await pool.query('SELECT email FROM app_users WHERE id=$1 AND active=true',[accountId])).rows[0]?.email;
 if(!to)return;
 const outboxId=randomUUID();
 const key=process.env.BREVO_API_KEY;const from=process.env.MAIL_FROM;
 if(!key||!from){
  await pool.query("INSERT INTO notification_email_outbox(id,notification_id,account_id,to_email,subject,body,status,provider,error) VALUES($1,$2,$3,$4,$5,$6,'skipped_no_config','brevo','Email is not configured on this deployment. Set BREVO_API_KEY and MAIL_FROM to enable delivery.')",[outboxId,id,accountId,to,n.title,n.body]);
  return;
 }
 try{
  const r=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':key,'content-type':'application/json'},body:JSON.stringify({sender:{email:from,name:'Accadon'},to:[{email:to}],subject:n.title,textContent:n.body})});
  if(r.ok)await pool.query("INSERT INTO notification_email_outbox(id,notification_id,account_id,to_email,subject,body,status,provider,sent_at) VALUES($1,$2,$3,$4,$5,$6,'sent','brevo',now())",[outboxId,id,accountId,to,n.title,n.body]);
  else await pool.query("INSERT INTO notification_email_outbox(id,notification_id,account_id,to_email,subject,body,status,provider,error) VALUES($1,$2,$3,$4,$5,$6,'failed','brevo',$7)",[outboxId,id,accountId,to,n.title,n.body,`Brevo returned ${r.status}`]);
 }catch(e){
  await pool.query("INSERT INTO notification_email_outbox(id,notification_id,account_id,to_email,subject,body,status,provider,error) VALUES($1,$2,$3,$4,$5,$6,'failed','brevo',$7)",[outboxId,id,accountId,to,n.title,n.body,'Delivery attempt failed before a provider response.']);
 }
}

/* Match reminders: an allocated player (and their parent/guardian) is reminded
   about a scheduled match inside the next 72 hours. Generated when the bell or
   centre is read, de-duplicated per match, so no scheduler is needed and the
   reminder is visible the moment they open Accadon. In-app only: push,
   WhatsApp and SMS are not configured and are never claimed. */
export async function ensureMatchReminders(pool:pg.Pool,accountId:string):Promise<void>{
 try{
  await ensureNotificationColumns(pool);
  const rows=(await pool.query(`SELECT m.id,m.scheduled_at,m.court,t.name AS tournament_name,
    pa.display_name AS a_name,pb.display_name AS b_name
    FROM tournament_matches m
    JOIN tournament_draws d ON d.id=m.draw_id AND d.status='active'
    JOIN tournaments t ON t.id=d.tournament_id
    LEFT JOIN player_profiles pa ON pa.id=m.player_a
    LEFT JOIN player_profiles pb ON pb.id=m.player_b
    WHERE m.scheduled_at IS NOT NULL AND m.scheduled_at>now()-interval '2 hours'
      AND m.scheduled_at<now()+interval '72 hours'
      AND m.status NOT IN ('completed','bye')
      AND EXISTS (SELECT 1 FROM player_profiles p WHERE p.id IN (m.player_a,m.player_b)
        AND (p.account_id=$1 OR EXISTS (SELECT 1 FROM guardian_profile_links g
          WHERE g.child_profile_id=p.id AND g.guardian_account_id=$1 AND g.status='verified')))
    ORDER BY m.scheduled_at LIMIT 20`,[accountId])).rows as {id:string;scheduled_at:string;court:string|null;tournament_name:string;a_name:string|null;b_name:string|null}[];
  for(const m of rows){
   const link='#/app?match='+m.id;
   const seen=(await pool.query("SELECT 1 FROM notifications WHERE account_id=$1 AND kind='match_reminder' AND link=$2 LIMIT 1",[accountId,link])).rows[0];
   if(seen)continue;
   const when=new Date(m.scheduled_at).toLocaleString('en-IN',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});
   await notify(pool,accountId,{kind:'match_reminder',title:'Match reminder',
    body:`${m.a_name||'Player'} vs ${m.b_name||'Player'} in ${m.tournament_name} at ${when}${m.court?' on '+m.court:''}.`,
    link,subject:m.tournament_name,eventAt:m.scheduled_at});
  }
 }catch{/* reminders never block the notification centre */}
}
export function notificationsRouter(pool:pg.Pool){
 const router=express.Router();
 router.get('/notifications',async(_req,res,next)=>{try{await ensureNotificationColumns(pool);const a=res.locals.actor as Actor;await ensureMatchReminders(pool,a.id);const rows=await pool.query('SELECT id,kind,title,body,link,read_at,created_at,actor_name,subject,event_at FROM notifications WHERE account_id=$1 ORDER BY created_at DESC LIMIT 100',[a.id]);res.json({notifications:rows.rows.map((r:{body:string})=>({...r,text:r.body}))})}catch(e){next(e)}});
 router.get('/notifications/unread-count',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;await ensureMatchReminders(pool,a.id);const r=await pool.query('SELECT count(*)::int AS n FROM notifications WHERE account_id=$1 AND read_at IS NULL',[a.id]);res.json({unread:r.rows[0].n})}catch(e){next(e)}});
 router.post('/notifications/:id/read',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const id=z.uuid().parse(req.params.id);const r=await pool.query('UPDATE notifications SET read_at=now() WHERE id=$1 AND account_id=$2 AND read_at IS NULL',[id,a.id]);if(!r.rowCount)res.status(404).json({error:'Notification not found.'});else res.json({read:true})}catch(e){next(e)}});
 router.post('/notifications/read-all',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;await pool.query('UPDATE notifications SET read_at=now() WHERE account_id=$1 AND read_at IS NULL',[a.id]);res.json({read:true})}catch(e){next(e)}});
 router.get('/notification-prefs',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;const p=(await pool.query('SELECT email_enabled FROM notification_prefs WHERE account_id=$1',[a.id])).rows[0];res.json({email_enabled:p?p.email_enabled:true,whatsapp_enabled:false,whatsapp_note:'WhatsApp notifications need API access, which is not configured. Nothing is sent over WhatsApp.'})}catch(e){next(e)}});
 router.put('/notification-prefs',async(req,res,next)=>{try{const a=res.locals.actor as Actor;const i=z.object({email_enabled:z.boolean()}).parse(req.body);await pool.query('INSERT INTO notification_prefs(account_id,email_enabled,updated_at) VALUES($1,$2,now()) ON CONFLICT(account_id) DO UPDATE SET email_enabled=$2,updated_at=now()',[a.id,i.email_enabled]);res.json({saved:true})}catch(e){next(e)}});
 router.get('/notification-email-log',async(_req,res,next)=>{try{const a=res.locals.actor as Actor;if(!['superadmin','academy_admin'].includes(a.role)){res.status(403).json({error:'This role cannot perform that action.'});return}const rows=await pool.query(`SELECT o.id,o.to_email,o.subject,o.status,o.provider,o.error,o.created_at,o.sent_at FROM notification_email_outbox o JOIN app_users u ON u.id=o.account_id LEFT JOIN notifications n ON n.id=o.notification_id WHERE ($1::uuid IS NULL OR u.academy_id=$1 OR n.academy_id=$1) ORDER BY o.created_at DESC LIMIT 100`,[a.role==='superadmin'?null:a.academy_id]);res.json({log:rows.rows})}catch(e){next(e)}});
 return router;
}
