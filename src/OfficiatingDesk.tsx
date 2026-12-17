import {useState} from 'react';
import {MatchSheet,MatchSheetHead} from './MatchSheet';
import {AppDialog} from './AppDialog';
import {api} from './LiveWorkspace';
import {dateLabel} from './format-date';

/* The umpire's desk. A player who is assigned to a table sees the fixtures that
   are ready to score at that table, enters the result, and the fixture leaves
   the list because it is no longer waiting. Nothing here needs a manager
   account: the assignment is the permission. */

type Match={id:string;round:number;position:number;court:string;scheduled_at:string|null;format:string;player_a_name:string;player_b_name:string;best_of?:number|null};
export type OfficiatingRow={id:string;role:'co_organiser'|'umpire';court_name:string|null;venue_name:string|null;tournament_id:string;tournament_name:string;sport:string;tournament_status:string;starts_on:string|null;ready:number;matches:Match[]};

const fmtWhen=(iso:string)=>new Date(iso).toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});

function ScoreForm({match,onSaved}:{match:Match;onSaved:()=>Promise<void>}){
 const [sets,setSets]=useState([{a:'',b:''},{a:'',b:''}]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
 async function save(){
  const played=sets.filter(s=>s.a!==''&&s.b!=='').map(s=>({a:Number(s.a),b:Number(s.b)}));
  if(!played.length){setError('Enter at least one set score.');return}
  setBusy(true);setError('');
  try{await api('/matches/'+match.id+'/score','POST',{result_type:'played',sets:played});setDone(true);await onSaved()}
  catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 if(done)return <p className="live-success" role="status">Result saved. The fixture has left your list.</p>;
 return <div className="off-score">
  {sets.map((s,i)=><span key={i} className="off-score-set">
   <label>Set {i+1}<span><input aria-label={`Set ${i+1} ${match.player_a_name}`} inputMode="numeric" maxLength={2} value={s.a} onChange={e=>setSets(sets.map((x,j)=>j===i?{...x,a:e.target.value.replace(/\D/g,'')}:x))}/><em>–</em><input aria-label={`Set ${i+1} ${match.player_b_name}`} inputMode="numeric" maxLength={2} value={s.b} onChange={e=>setSets(sets.map((x,j)=>j===i?{...x,b:e.target.value.replace(/\D/g,'')}:x))}/></span></label>
  </span>)}
  {sets.length<3?<button type="button" className="live-secondary off-add-set" onClick={()=>setSets([...sets,{a:'',b:''}])}>Add set</button>:null}
  <button type="button" className="button primary" disabled={busy} onClick={()=>void save()}>{busy?'Saving…':'Record result'}</button>
  {error?<p className="live-error" role="alert">{error}</p>:null}
 </div>;
}

export function OfficiatingDesk({rows,onScored}:{rows:OfficiatingRow[];onScored:()=>Promise<void>}){
 const [open,setOpen]=useState<string|null>(null);
 /* the same sheet as everywhere else, so a fixture at the umpire's table can be
    read in full before it is scored */
 const [sheet,setSheet]=useState<{m:OfficiatingRow['matches'][number];last:number;event:string}|null>(null);
 if(!rows.length)return <div className="live-empty"><h3>You are not umpiring anywhere yet</h3>
  <p>An organiser adds you to an event from the tournament's Settings → Roles, with the table you own. Once they do, the fixtures waiting at your table appear here and you score them from this page.</p></div>;
 return <div className="off-desk">
  {rows.map(r=><section key={r.id} className="off-event">
   <header className="off-event-head">
    <div><h3>{r.tournament_name}</h3><small>{r.role==='co_organiser'?'Co-organiser':`Umpire · ${r.court_name||'any table'}`}{r.venue_name?` · ${r.venue_name}`:''}{r.starts_on?` · ${dateLabel(r.starts_on)}`:''}</small></div>
    <span className={'ui-chip '+(r.ready?'green':'')}>{r.ready?`${r.ready} ready to score`:'Nothing waiting'}</span>
   </header>
   {!r.matches.length?<p className="live-muted">{r.role==='co_organiser'?'Every fixture on this event has been played.':'No fixture at your table is ready yet. A fixture appears here once both players are known and it has not been played.'}</p>:
    <ul className="off-fixtures">{r.matches.map(m=><li key={m.id}>
     <button type="button" className="off-fixture-main" onClick={()=>setSheet({m,last:Math.max(m.round,...r.matches.map(x=>x.round)),event:r.tournament_name})} aria-label={`Open the sheet for ${m.player_a_name} against ${m.player_b_name}`}><b>{m.player_a_name} <em>v</em> {m.player_b_name}</b>
      <span>Round {m.round}{m.court?` · ${m.court}`:''}{m.scheduled_at?` · ${fmtWhen(m.scheduled_at)}`:' · time not set'}</span></button>
     {open===m.id?<ScoreForm match={m} onSaved={async()=>{setOpen(null);await onScored()}}/>:
      <button type="button" className="button primary" onClick={()=>setOpen(m.id)}>Enter score</button>}
    </li>)}</ul>}
  </section>)}
  {sheet&&<AppDialog title={`${sheet.m.player_a_name||'To be decided'} vs ${sheet.m.player_b_name||'To be decided'}`} heading={<MatchSheetHead bestOf={sheet.m.best_of??null} match={sheet.m} lastRound={sheet.last} sport="table_tennis" tournament={sheet.event}/>} onClose={()=>setSheet(null)}>
   <MatchSheet bestOf={sheet.m.best_of??null} match={sheet.m} lastRound={sheet.last} sport="table_tennis" tournament={sheet.event}/>
  </AppDialog>}
 </div>;
}
