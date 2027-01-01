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
 const bestOf=match.best_of&&match.best_of>1?match.best_of:5,need=Math.ceil(bestOf/2);
 const [step,setStep]=useState<'toss'|'side'|'play'>('toss');
 const [toss,setToss]=useState<'a'|'b'>('a'),[sideA,setSideA]=useState<'left'|'right'>('left'),[firstServer,setFirstServer]=useState<'a'|'b'>('a');
 const [games,setGames]=useState<{a:number;b:number}[]>([]),[pts,setPts]=useState({a:0,b:0}),[history,setHistory]=useState<('a'|'b')[]>([]);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState(false);
 const wonA=games.filter(g=>g.a>g.b).length,wonB=games.length-wonA;
 const matchWinner=wonA>=need?'a':wonB>=need?'b':null;
 const totalPts=pts.a+pts.b,deuce=pts.a>=10&&pts.b>=10;
 const serverInGame=(deuce?totalPts:Math.floor(totalPts/2))%2===0?firstServer:(firstServer==='a'?'b':'a');
 const server=games.length%2===0?serverInGame:(serverInGame==='a'?'b':'a');
 const name=(side:'a'|'b')=>side==='a'?match.player_a_name:match.player_b_name;
 const decidingGame=games.length===bestOf-1;
 const swappedAtFive=decidingGame&&Math.max(pts.a,pts.b)>=5;
 const sideNow=(side:'a'|'b')=>{const start=side==='a'?sideA:(sideA==='left'?'right':'left');const flips=games.length+(swappedAtFive?1:0);return flips%2===0?start:(start==='left'?'right':'left')};
 async function begin(){setBusy(true);setError('');try{await api('/matches/'+match.id+'/start','POST',{toss_winner_side:toss,side_a:sideA,first_server_side:firstServer});setStep('play')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 function point(side:'a'|'b'){if(matchWinner)return;const next={...pts,[side]:pts[side]+1};setHistory([...history,side]);
  if(next[side]>=11&&Math.abs(next.a-next.b)>=2){setGames([...games,next]);setPts({a:0,b:0})}else setPts(next)}
 function undo(){const last=history[history.length-1];if(!last)return;setHistory(history.slice(0,-1));
  if(pts.a===0&&pts.b===0&&games.length){const g=games[games.length-1];setGames(games.slice(0,-1));setPts({a:g.a-(last==='a'?1:0),b:g.b-(last==='b'?1:0)})}
  else setPts({...pts,[last]:Math.max(0,pts[last]-1)})}
 async function save(){if(matchWinner&&!window.confirm(`Finish match? ${name(matchWinner)} wins ${wonA}-${wonB}. Everyone is notified and the next fixture updates.`))return;if(!matchWinner){setError(`Best of ${bestOf}: first to ${need} games wins.`);return}
  setBusy(true);setError('');try{await api('/matches/'+match.id+'/score','POST',{result_type:'played',sets:games,toss_winner_side:toss,side_a:sideA,first_server_side:firstServer});setDone(true);await onSaved()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 if(done)return <p className="live-success" role="status">Match over. Winner and next fixture updated automatically.</p>;
 if(step==='toss')return <div className="off-score"><h4>1 · Toss — who won?</h4>
  {(['a','b'] as const).map(side=><button key={side} type="button" className={toss===side?'button primary':'live-secondary'} onClick={()=>{setToss(side);setFirstServer(side)}}>{name(side)}</button>)}
  <button type="button" className="button primary" onClick={()=>setStep('side')}>Next: side selection</button></div>;
 if(step==='side')return <div className="off-score"><h4>2 · Side and serve</h4>
  <p className="live-muted">{name(toss)} won the toss. Players stand opposite each other: choose {match.player_a_name}&apos;s starting side ({match.player_b_name} takes the other side) and who serves first. Sides swap after every set.</p>
  {(['left','right'] as const).map(side=><button key={side} type="button" className={sideA===side?'button primary':'live-secondary'} onClick={()=>setSideA(side)}>{match.player_a_name} starts {side}</button>)}
  {(['a','b'] as const).map(side=><button key={side} type="button" className={firstServer===side?'button primary':'live-secondary'} onClick={()=>setFirstServer(side)}>{name(side)} serves first</button>)}
  <button type="button" className="button primary" disabled={busy} onClick={()=>void begin()}>{busy?'Starting…':'Start match — table occupied'}</button>
  {error?<p className="live-error" role="alert">{error}</p>:null}</div>;
 return <div className="off-score">
  <p className="live-muted">Game {games.length+1} of best of {bestOf} · Games {wonA}–{wonB}{games.length?` · ${games.map(g=>`${g.a}-${g.b}`).join(', ')}`:''} · Sides swap after every set{decidingGame?' · deciding set: swap again when a player reaches 5':''}</p>
  {decidingGame&&Math.max(pts.a,pts.b)===5&&<p className="live-success" role="status">5 points reached in the deciding set — swap sides now.</p>}
  <p className="live-muted">{match.player_a_name}: {sideNow('a')} side · {match.player_b_name}: {sideNow('b')} side</p>
  {(['a','b'] as const).map(side=><button key={side} type="button" className="button primary" style={{minHeight:72,fontSize:20}} disabled={!!matchWinner} onClick={()=>point(side)}>
   {server===side&&!matchWinner?'● Serve · ':''}{name(side)} — {pts[side]} <small>tap for point</small></button>)}
  {matchWinner&&<p className="live-success" role="status">Winner: {name(matchWinner)} ({wonA}–{wonB}). Wrong tap? Undo before finishing.</p>}
  <button type="button" className="live-secondary" disabled={!history.length} onClick={undo}>{pts.a===0&&pts.b===0&&games.length?'Undo last set point':'Undo last point'}</button>
  <button type="button" className="button primary" disabled={busy||!matchWinner} onClick={()=>void save()}>{busy?'Saving…':'Finish match and notify everyone'}</button>
  {error?<p className="live-error" role="alert">{error}</p>:null}
 </div>;
}

export function OfficiatingDesk({rows,onScored}:{rows:OfficiatingRow[];onScored:()=>Promise<void>}){
 const [open,setOpen]=useState<string|null>(null);
 /* the same sheet as everywhere else, so a fixture at the umpire's table can be
    read in full before it is scored */
 const [sheet,setSheet]=useState<{m:OfficiatingRow['matches'][number];last:number;event:string}|null>(null);
 if(!rows.length)return <div className="live-empty"><h3>You are not umpiring anywhere yet</h3>
  <p>An organiser adds you to an event from the tournament's Settings / Roles, with the table you own. Once they do, the fixtures waiting at your table appear here and you score them from this page.</p></div>;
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
      <button type="button" className="button primary" onClick={()=>setOpen(m.id)}>Start match</button>}
    </li>)}</ul>}
  </section>)}
  {sheet&&<AppDialog title={`${sheet.m.player_a_name||'To be decided'} vs ${sheet.m.player_b_name||'To be decided'}`} heading={<MatchSheetHead bestOf={sheet.m.best_of??null} match={sheet.m} lastRound={sheet.last} sport="table_tennis" tournament={sheet.event}/>} onClose={()=>setSheet(null)}>
   <MatchSheet bestOf={sheet.m.best_of??null} match={sheet.m} lastRound={sheet.last} sport="table_tennis" tournament={sheet.event}/>
  </AppDialog>}
 </div>;
}
