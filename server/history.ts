import type pg from 'pg';import {roundRobinStandings} from './draws.js';
// Per-profile tournament history: saved entries with draw outcomes and match rows.
// Shared by the parent workspace and the player/family activity view.
export async function profileTournamentHistory(pool:pg.Pool,profileId:string){
 const entries=(await pool.query("SELECT e.id,e.player_id,e.profile_id,e.category_id,e.status,e.created_at,t.id AS tournament_id,t.name,t.sport,t.format,t.status AS tournament_status,t.starts_on,t.venue,COALESCE(ac.name,ou.display_name) AS academy_name FROM tournament_entries e JOIN tournaments t ON t.id=e.tournament_id LEFT JOIN academies ac ON ac.id=t.academy_id JOIN app_users ou ON ou.id=t.owner_id WHERE e.profile_id=$1 ORDER BY e.created_at DESC LIMIT 100",[profileId])).rows;
 const history=[];
 for(const e of entries){
  const draw=(await pool.query("SELECT id,format FROM tournament_draws WHERE tournament_id=$1 AND status='active' AND (category_id=$2 OR category_id IS NULL) ORDER BY (category_id IS NULL), created_at DESC LIMIT 1",[e.tournament_id,e.category_id??null])).rows[0];
  let matches:Record<string,unknown>[]=[];let outcome:Record<string,unknown>|null=null;
  if(draw){
   const all=(await pool.query('SELECT id,round,position,player_a,player_b,score_a,score_b,status,winner_id,sets,court,scheduled_at,group_label,result_type FROM tournament_matches WHERE draw_id=$1 ORDER BY round,position',[draw.id])).rows;
   /* 044: a match names the entrant profile, not the account that paid, so the
      entry's profile is the key. Legacy rows that still carry the account id keep
      matching through the fallback. */
   const key=((e as {profile_id?:string|null}).profile_id??e.player_id) as string;
   const mine=all.filter(m=>m.player_a===key||m.player_b===key||m.player_a===e.player_id||m.player_b===e.player_id);
   const ids=[...new Set(all.flatMap(m=>[m.player_a,m.player_b]).filter(Boolean))];
   const profileNames=(ids.length?(await pool.query('SELECT id,display_name FROM player_profiles WHERE id=ANY($1::uuid[])',[ids])).rows:[]);
   const accountIds=ids.filter(id=>!profileNames.some(r=>r.id===id));
   const accountNames=accountIds.length?(await pool.query('SELECT id,display_name FROM app_users WHERE id=ANY($1::uuid[])',[accountIds])).rows:[];
   const names=Object.fromEntries([...profileNames,...accountNames].map(r=>[r.id,r.display_name]));
   matches=mine.map(m=>{const mine_a=m.player_a===key||m.player_a===e.player_id;const opp=mine_a?m.player_b:m.player_a;return{id:m.id,round:m.round,position:m.position,status:m.status,sets:m.sets||null,court:m.court,scheduled_at:m.scheduled_at,group_label:m.group_label,result_type:m.result_type,score_for:mine_a?m.score_a:m.score_b,score_against:mine_a?m.score_b:m.score_a,opponent_name:opp?names[opp]||'Unknown player':null,result:m.status==='bye'?'bye':m.status!=='completed'?'scheduled':(m.winner_id===key||m.winner_id===e.player_id)?'won':'lost'}});
   const complete=all.every(m=>m.status!=='scheduled');
   if(draw.format==='round_robin'){const table=roundRobinStandings(all);const rank=table.findIndex(r=>r.player_id===key||r.player_id===e.player_id);const row=rank>=0?table[rank]:null;outcome={kind:'round_robin',complete,rank:rank>=0?rank+1:null,of:table.length,played:row?row.played:0,won:row?row.won:0,drawn:row?row.drawn:0,lost:row?row.lost:0,points:row?row.points:0}}
   else{const maxRound=all.length?Math.max(...all.map(m=>m.round)):0;const fin=all.find(m=>m.round===maxRound);let eliminated:null|number=null;for(const m of all)if(m.status==='completed'&&m.winner_id&&(m.player_a===key||m.player_b===key||m.player_a===e.player_id||m.player_b===e.player_id)&&m.winner_id!==e.player_id&&(eliminated===null||m.round>eliminated))eliminated=m.round;outcome={kind:'elimination',complete,rounds:maxRound,champion:Boolean(complete&&fin&&fin.winner_id===e.player_id),eliminated_round:eliminated}}
  }
  history.push({id:e.id,status:e.status,name:e.name,sport:e.sport,format:e.format,tournament_status:e.tournament_status,starts_on:e.starts_on,venue:e.venue,academy_name:e.academy_name,created_at:e.created_at,draw_format:draw?draw.format:null,matches,outcome});
 }
 return history}
// Training context for a profile: batch membership and coach assessments.
export async function profileTraining(pool:pg.Pool,profileId:string){
 const batches=(await pool.query("SELECT b.id,b.name,b.sport,b.schedule_label,b.venue,b.active,ac.name AS academy_name,co.display_name AS coach_name,bm.created_at AS joined_at FROM batch_members bm JOIN batches b ON b.id=bm.batch_id JOIN academy_memberships m ON m.id=bm.membership_id JOIN academies ac ON ac.id=b.academy_id LEFT JOIN app_users co ON co.id=b.coach_id WHERE m.profile_id=$1 ORDER BY bm.created_at DESC LIMIT 100",[profileId])).rows;
 const assessments=(await pool.query("SELECT s.id,s.assessed_on,s.rating,s.strengths,s.focus,b.name AS batch_name,b.sport AS batch_sport,co.display_name AS coach_name,ac.name AS academy_name FROM assessments s LEFT JOIN batches b ON b.id=s.batch_id JOIN academies ac ON ac.id=s.academy_id LEFT JOIN app_users co ON co.id=s.coach_id WHERE s.profile_id=$1 ORDER BY s.assessed_on DESC LIMIT 100",[profileId])).rows;
 return{batches,assessments}}
