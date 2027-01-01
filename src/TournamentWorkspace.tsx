import {useEffect,useMemo,useState} from 'react';
import {api} from './LiveWorkspace';
import {dateLabel} from './format-date';
import {DrawPanel} from './DrawPanel';
import {AppDialog} from './AppDialog';
import {MatchSheet,MatchSheetHead,type SheetMatch} from './MatchSheet';
import {plural} from './plural';
import {VenuesPanel} from './VenuesPanel';
import {StaffPanel} from './StaffPanel';
import {OptionsPanel} from './OptionsPanel';
import {BrandingPanel,SponsorsPanel} from './BrandingPanels';
import {GalleryPanel,StreamsPanel,FinancesPanel} from './TournamentPanels';
import './tournament-workspace.css';

/* The ten-section tournament workspace. Tab order follows the reference the
   organiser walked through: Home, Participants, Schedule, Standings, All
   Results, Statistics, Gallery, Streams, Finances, Settings. Every panel reads
   live data from the routes that already exist; a panel whose records are not
   built yet says so instead of inventing rows. */

type Cat={id:string;label:string;event_type:string;kind?:string;fee_paise:number;max_entries:number|null;best_of?:number|null;entries?:number;format?:string|null;prizes?:Prize[]};
type Prize={position:string;kind:string;amount_paise:number|null;note:string|null};
type Entry={id:string;status:string;player_name:string;participant_name?:string;category_id:string|null;seed:number|null;created_at:string;updated_at?:string|null};
type T={id:string;name:string;sport:string;format:string;status:string;venue:string;starts_on:string|null;ends_on?:string|null;academy_name:string;entry_fee_paise?:number;description?:string;registration_opens?:string|null;registration_closes?:string|null;entry_scope?:'open'|'club'};
type GameSet={a:number;b:number};
type Match={id:string;round:number;position:number;player_a_name:string|null;player_b_name:string|null;winner_name:string|null;score_a:number|null;score_b:number|null;sets:GameSet[]|null;result_type:string|null;status:string;scheduled_at:string|null;court:string;group_label?:string|null};
type Standing={player_id:string;name:string;played:number;won:number;drawn:number;lost:number;points:number;score_for:number;score_against:number;points_for:number;points_against:number};
type Results={format:string;complete:boolean;champion?:string|null;standings?:Standing[];groups?:{group:string;rows:Standing[]}[]|null;rounds?:{round:number;matches:Match[]}[]};

const fmt=(f:string)=>f.replaceAll('_',' ');
const inr=(p:number)=>'₹'+(p/100).toLocaleString('en-IN');
const fmtWhen=(iso:string)=>new Date(iso).toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
const toLocalInput=(iso:string)=>{const d=new Date(iso);const p=(n:number)=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`};
const roundName=(r:number,total:number)=>{const left=total-r+1;if(left===1)return 'Final';if(left===2)return 'Semi-finals';if(left===3)return 'Quarter-finals';return `Round ${r}`};
const POSITION:Record<string,string>={winner:'Winner',runner_up:'Runner-up',semi_finalist:'Semi-finalist',quarter_finalist:'Quarter-finalist',participation:'Participation',other:'Prize'};
const prizeText=(p:Prize)=>p.kind==='cash'?inr(p.amount_paise||0):p.kind==='cup'?'Cup / trophy':p.kind==='medal'?'Medal':p.note||'Prize';

const TABS=[['home','Home'],['participants','Participants'],['schedule','Schedule'],['standings','Standings'],['results','All Results'],['statistics','Statistics'],['gallery','Gallery'],['streams','Streams'],['finances','Finances'],['settings','Settings']] as const;
type TabId=typeof TABS[number][0];

function Empty({title,copy}:{title:string;copy:string}){return <div className="tour-ws-empty"><b>{title}</b><p>{copy}</p></div>}

/* A fixture row: time and table are editable in place by whoever runs the event. */
function FixtureRow({m,rounds,canManage,busy,save,courts,onOpen}:{m:Match;rounds:number;canManage:boolean;busy:boolean;save:(id:string,body:{scheduled_at:string|null;court:string})=>void;courts:string[];onOpen?:(m:Match)=>void}){
 const [open,setOpen]=useState(false);
 const [at,setAt]=useState(m.scheduled_at?toLocalInput(m.scheduled_at):'');
 const [court,setCourt]=useState(m.court||'');
 const done=m.status==='completed';
 const score=done?(m.sets?.length?m.sets.map(s=>`${s.a}–${s.b}`).join(' '):`${m.score_a??''}–${m.score_b??''}`):'';
 /* a bye is not a fixture: one quiet line, no opponent, no chip. */
 if(m.status==='bye')return <div className="draw-bye"><b>{m.player_a_name||m.player_b_name||'A player'}</b> had the bye</div>;
 return <div className="tour-ws-fixture" onClick={e=>{if(!onOpen)return;if((e.target as HTMLElement).closest('button,input,select'))return;onOpen(m)}}>
  <div className="tour-ws-fixture-main">
   <span className="tour-ws-fixture-when">{m.scheduled_at?fmtWhen(m.scheduled_at):'Time not set'}</span>
   <span className="tour-ws-fixture-court">{m.court||'Table not set'}</span>
   <span className="tour-ws-fixture-players">{m.player_a_name||'Winner of earlier match'} <em>v</em> {m.player_b_name||'Winner of earlier match'}</span>
   <span className={'ui-chip '+(done?'green':m.status==='bye'?'amber':'')}>{done?score||'Completed':m.status==='bye'?'Bye':'Scheduled'}</span>
   {done&&m.winner_name?<span className="tour-ws-fixture-winner">{m.winner_name} won</span>:null}
   {canManage&&!done&&m.status!=='bye'?<button type="button" className="live-secondary" disabled={busy} onClick={()=>setOpen(v=>!v)}>{open?'Close':'Set time'}</button>:null}
  </div>
  {open&&canManage?<div className="draw-score-row tour-ws-fixture-edit">
   <input type="datetime-local" aria-label="Match time" value={at} onChange={e=>setAt(e.target.value)}/>
   <input type="text" aria-label="Table or court" maxLength={60} placeholder="Table 1" list="tour-ws-courts" value={court} onChange={e=>setCourt(e.target.value)}/>
   <button type="button" className="button primary" disabled={busy} onClick={()=>{save(m.id,{scheduled_at:at?new Date(at).toISOString():null,court});setOpen(false)}}>Save fixture</button>
  </div>:null}
 </div>;
}

export function TournamentWorkspace({t,role,cats,entries,prizes,canManage,onEdit,reload}:{t:T;role:string;cats:Cat[];entries:Entry[];prizes:Prize[];canManage:boolean;onEdit:()=>void;reload:()=>Promise<void>}){
 const [tab,setTab]=useState<TabId>('home');const [sheetMatch,setSheetMatch]=useState<SheetMatch|null>(null);
 /* a section change inside a tournament gets the same short enter as a view change */
 useEffect(()=>{
  const el=document.querySelector<HTMLElement>('.tb-main');
  if(!el)return;
  el.classList.remove('view-enter');
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  void el.offsetWidth;
  el.classList.add('view-enter');
 },[tab]);
 const [reloadTick,setReloadTick]=useState(0);
 const [cat,setCat]=useState<string>('');const [schedQ,setSchedQ]=useState('');const [schedLimit,setSchedLimit]=useState(20);const [schedFilter,setSchedFilter]=useState('all');
 const [draw,setDraw]=useState<{matches:Match[];draw:{format:string;category_label?:string|null}}|null>(null);
 const [results,setResults]=useState<Results|null>(null);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 const [courts,setCourts]=useState<string[]>([]);
 const [staffCount,setStaffCount]=useState(0);
 const [optionNote,setOptionNote]=useState('Registration rules and entry limits');
 const [brandNote,setBrandNote]=useState('Event colours and logo');
 const [sponsorCount,setSponsorCount]=useState(0);
 const [mediaCount,setMediaCount]=useState(0);
 const [streamCount,setStreamCount]=useState(0);
 const [totals,setTotals]=useState({due:0,paid:0,owed_prizes:0});
 const accepted=entries.filter(e=>e.status==='accepted'),pending=entries.filter(e=>e.status==='submitted');
 const catName=(id:string|null)=>cats.find(c=>c.id===id)?.label||'Category not set';

 async function run(fn:()=>Promise<void>,ok?:string){setBusy(true);setError('');setNotice('');try{await fn();if(ok)setNotice(ok)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}

 useEffect(()=>{
  let live=true;
  const q=cat?`?category_id=${cat}`:'';
  setDraw(null);setResults(null);
  void (async()=>{
   try{const d=await api('/tournaments/'+t.id+'/draw'+q) as {matches:Match[];draw:{format:string;category_label?:string|null}};if(live)setDraw(d)}catch{/* no draw yet is a normal state */}
   try{const r=await api('/tournaments/'+t.id+'/results'+q) as Results;if(live)setResults(r)}catch{/* no results yet is a normal state */}
  })();
  return ()=>{live=false};
 },[t.id,cat,reloadTick]);

 const matches=draw?.matches||[];
 /* whose path this is: the entrant's own name, or the children's when a family entered */
 const ownNames=[...new Set(entries.map(e=>e.participant_name||e.player_name).filter(Boolean))] as string[];
 const isRR=(draw?.draw.format||results?.format||t.format)==='round_robin';
 const roundLabel=(r:number)=>isRR?`Round ${r}`:roundName(r,totalRounds);
 const totalRounds=matches.length?Math.max(...matches.map(m=>m.round)):0;
 const completed=matches.filter(m=>m.status==='completed');
 const next=machesNext(matches);
 const allResults=useMemo(()=>{
  /* A round robin answers the results route with standings only, so the played
     matches come from the draw there and from the rounds list otherwise. */
  /* every role reads the event-wide played list from the results route */
  const playedRows=(results as {played?:{round:number;position:number;player_a_name:string|null;player_b_name:string|null;winner_name:string|null;score_a:number|null;score_b:number|null;sets:{a:number;b:number}[]|null;result_type:string|null}[]}|null)?.played;
  if(playedRows)return [...playedRows].sort((a,b)=>b.round-a.round||a.position-b.position);
  const rounds=results?.rounds||[];
  const flat=rounds.length
   ? rounds.flatMap(r=>r.matches.filter(m=>m.status==='completed').map(m=>({...m,round:r.round})))
   : matches.filter(m=>m.status==='completed').map(m=>({...m,round:m.round}));
  return flat.sort((a,b)=>b.round-a.round||a.position-b.position);
 },[results,matches]);

 const stats=useMemo(()=>{
  const rows=new Map<string,{name:string;played:number;won:number;lost:number;pointsFor:number;pointsAgainst:number;setsFor:number;setsAgainst:number}>();
  const bump=(name:string)=>rows.get(name)||rows.set(name,{name,played:0,won:0,lost:0,pointsFor:0,pointsAgainst:0,setsFor:0,setsAgainst:0}).get(name)!;
  for(const m of allResults){
   if(!m.player_a_name||!m.player_b_name)continue;
   const a=bump(m.player_a_name),b=bump(m.player_b_name);
   a.played++;b.played++;
   const sa=m.sets?.length?m.sets.reduce((n,s)=>n+s.a,0):(m.score_a??0);
   const sb=m.sets?.length?m.sets.reduce((n,s)=>n+s.b,0):(m.score_b??0);
   a.pointsFor+=sa;a.pointsAgainst+=sb;b.pointsFor+=sb;b.pointsAgainst+=sa;
   a.setsFor+=(m.sets||[]).filter(s=>s.a>s.b).length;b.setsFor+=(m.sets||[]).filter(s=>s.b>s.a).length;
   if(m.winner_name===m.player_a_name){a.won++;b.lost++}else if(m.winner_name===m.player_b_name){b.won++;a.lost++}
  }
  return [...rows.values()].sort((x,y)=>y.won-x.won||(y.pointsFor-y.pointsAgainst)-(x.pointsFor-x.pointsAgainst)||x.name.localeCompare(y.name));
 },[allResults]);

 const fees=useMemo(()=>{
  let due=0;
  for(const e of accepted){const c=cats.find(c=>c.id===e.category_id);due+=c?.fee_paise||t.entry_fee_paise||0}
  return due;
 },[accepted,cats,t.entry_fee_paise]);
 const prizeCash=[...prizes,...cats.flatMap(c=>c.prizes||[])].filter(p=>p.kind==='cash').reduce((n,p)=>n+(p.amount_paise||0),0);

 async function saveFixture(id:string,body:{scheduled_at:string|null;court:string}){
  await run(async()=>{await api('/matches/'+id+'/schedule','PATCH',body);const q=cat?`?category_id=${cat}`:'';const d=await api('/tournaments/'+t.id+'/draw'+q) as {matches:Match[];draw:{format:string}};setDraw(d)},'Fixture saved. Players are notified.');
 }

 return <div className="tour-ws">
  <div className="tour-page-tabs tour-ws-tabs" role="tablist" aria-label="Tournament sections">
   {TABS.map(([id,label])=><button key={id} role="tab" aria-selected={tab===id} onClick={()=>setTab(id)}>{label}{id==='participants'&&entries.length?` (${entries.length})`:''}</button>)}
  </div>
  {cats.length>1&&['schedule','standings','results','statistics'].includes(tab)?<div className="tour-ws-cats" role="group" aria-label="Category">
   <button type="button" className={'ui-chip'+(cat===''?' green':'')} aria-pressed={cat===''} onClick={()=>setCat('')}>All categories</button>
   {cats.map(c=><button type="button" key={c.id} className={'ui-chip'+(cat===c.id?' green':'')} aria-pressed={cat===c.id} onClick={()=>setCat(c.id)}>{c.label}</button>)}
  </div>:null}
  {error?<p className="live-error" role="alert">{error}</p>:null}{notice?<p className="live-notice" role="status">{notice}</p>:null}

  {tab==='home'?<div className="tour-ws-home">
   <section className="tour-page-card"><h2>About this tournament</h2>
    {/* the state line comes from the event itself: champion, fixtures played, or nothing drawn */}
    <p className="tour-ws-state">{results?.champion?`Champion: ${results.champion}`:matches.length?(completed.length<matches.length?`${completed.length} of ${matches.length} fixtures played.`:'Every fixture has been played.'):'No fixtures yet. Accept entries, then draw the matches.'}</p>
    {t.description?<p className="tour-ws-desc">{t.description}</p>:<p className="live-muted">No description yet. Add one from Settings / Information so players know the format, rules and what to bring.</p>}
    <h3>Categories</h3>
    {!cats.length?<p className="live-muted">No categories yet. Add them from Settings / Categories before players can enter.</p>:
     <div className="tour-page-table"><table><thead><tr><th>Category</th><th>Event</th><th>Format</th><th>Entries</th><th>Fee</th></tr></thead><tbody>{cats.map(c=><tr key={c.id}><th>{c.label}</th><td>{c.event_type}{c.kind?` · ${c.kind}`:''}</td><td>{c.format?fmt(c.format):fmt(t.format)}</td><td>{c.entries||0}{c.max_entries?` / ${c.max_entries}`:''}</td><td>{c.fee_paise?inr(c.fee_paise):'Free'}</td></tr>)}</tbody></table></div>}
   </section>
   <aside className="tour-page-card tour-ws-side">{results?.champion?<><h2>Result</h2><p className="tour-ws-champion-banner"><small>Champion</small><b>{results.champion}</b><span>Final played · tournament complete</span></p></>:<><h2>Next up</h2>
    {next?<div className="tour-ws-next"><b>{next.player_a_name||'TBD'} <em>v</em> {next.player_b_name||'TBD'}</b><span>{next.scheduled_at?fmtWhen(next.scheduled_at):'Time not set'}{next.court?` · ${next.court}`:''}</span><small>{roundLabel(next.round)}</small></div>:
     <p className="live-muted">{matches.length?'Every fixture has been played.':'No fixtures yet. Accept entries, then draw the matches from the Draw & scoring panel.'}</p>}
    </>}<h2>Progress</h2>
    <dl className="tour-ws-facts"><div><dt>Fixtures</dt><dd>{matches.length}</dd></div><div><dt>Played</dt><dd>{completed.length}</dd></div><div><dt>Champion</dt><dd>{results?.champion||'Not decided'}</dd></div></dl>
    <h2>Organiser</h2><p className="tour-page-org-block">{t.academy_name}</p>
   </aside>
  </div>:null}

  {tab==='participants'?<section className="tour-page-card">{canManage&&<form className="walkin-inside" onSubmit={e=>{e.preventDefault();const fd=new FormData(e.currentTarget);void run(async()=>{await api('/tournaments/'+t.id+'/walk-in','POST',{display_name:String(fd.get('display_name')||'').trim(),phone:String(fd.get('phone')||'').trim()||undefined});await reload()},'Walk-in added to this tournament.');e.currentTarget.reset()}}><h3>Add walk-in entry</h3><input name="display_name" required minLength={2} placeholder="Player full name"/><input name="phone" inputMode="tel" placeholder="Phone (optional)"/><button className="button primary" disabled={busy}>Add to this tournament</button></form>}<div className="tour-page-card-head"><h2>Participants</h2><span className="tour-page-counts">{accepted.length} accepted · {pending.length} waiting · {entries.filter(e=>e.status==='rejected'||e.status==='withdrawn').length} not playing</span></div>
   {!entries.length?<Empty title="No entries yet" copy="When a player enters, their name, category and status appear here. Entry details are filled from the player's profile."/>:
    <div className="tour-page-table"><table className="is-stacked"><thead><tr><th>Player</th><th>Category</th><th>Entered</th><th>Status</th>{canManage&&pending.length>0?<th>Decision</th>:null}</tr></thead><tbody>{entries.map(e=><tr key={e.id}><th>{e.participant_name||e.player_name}{e.seed?<small>Seed {e.seed}</small>:null}</th><td data-label="Category">{catName(e.category_id)}</td><td data-label="Entered">{dateLabel(e.created_at)}</td><td data-label="Status"><span className={'ui-chip '+(e.status==='accepted'?'green':e.status==='submitted'?'amber':'red')}>{e.status}</span></td>{canManage&&pending.length>0?<td className="tour-page-decide" data-label="Decision">{e.status==='submitted'?<><button className="live-secondary" disabled={busy} onClick={()=>void run(async()=>{await api('/entries/'+e.id,'PATCH',{status:'rejected'});await reload()},'Entry declined.')}>Decline</button><button className="button primary" disabled={busy} onClick={()=>void run(async()=>{await api('/entries/'+e.id,'PATCH',{status:'accepted'});await reload()},'Entry accepted.')}>Accept</button></>:<span className="tour-page-decision">{e.status==='accepted'?'Accepted':e.status==='rejected'?'Rejected':'Withdrawn'}{e.updated_at?<small>{dateLabel(e.updated_at)}</small>:null}</span>}</td>:null}</tr>)}</tbody></table></div>}
  </section>:null}

  <datalist id="tour-ws-courts">{courts.map(c=><option key={c} value={c}/>)}</datalist>
  {tab==='schedule'?<section className="tour-page-card"><div className="tour-page-card-head"><h2>Schedule</h2><span className="tour-page-counts">{plural(matches.length,'fixture')} · {completed.length} played</span></div>
   <div className="sched-tools"><input type="search" placeholder="Search player, table, round" value={schedQ} onChange={e=>{setSchedQ(e.target.value);setSchedLimit(20)}} aria-label="Search schedule"/>
   {['all','scheduled','completed'].map(f=><button type="button" key={f} className={'ui-chip'+(schedFilter===f?' green':'')} aria-pressed={schedFilter===f} onClick={()=>{setSchedFilter(f);setSchedLimit(20)}}>{f==='all'?'All':f==='scheduled'?'To play':'Played'}</button>)}</div>
   {!matches.length?<Empty title="No fixtures yet" copy="The schedule appears once the draw is generated. Accept the entries, then generate the draw from the Draw & scoring panel."/>:
    [...new Set(matches.map(m=>m.round))].sort((a,b)=>a-b).map(r=><div key={r} className="tour-ws-round">
     <h3>{roundLabel(r)}<small>{plural(matches.filter(m=>m.round===r).length,'fixture')}</small></h3>
     {matches.filter(m=>m.round===r&&(schedFilter==='all'||(schedFilter==='completed'?m.status==='completed':m.status!=='completed'))&&(!schedQ||`${m.player_a_name} ${m.player_b_name} ${m.court} ${roundLabel(r)}`.toLowerCase().includes(schedQ.toLowerCase()))).sort((a,b)=>a.position-b.position).slice(0,schedLimit).map(m=><FixtureRow key={m.id} m={m} rounds={totalRounds} canManage={canManage} busy={busy} save={(id,body)=>void saveFixture(id,body)} courts={courts} onOpen={setSheetMatch}/>)}
    </div>)}
   {matches.length>schedLimit&&<button type="button" className="live-secondary sched-more" onClick={()=>setSchedLimit(n=>n+20)}>Show more fixtures ({matches.length-schedLimit} remaining)</button>}<div className="tour-ws-draw"><h3>{canManage?'Bracket & scoring':ownNames.length===1?`${ownNames[0]}'s path`:ownNames.length>1?'Your family\'s path':'Your path'}<small>{canManage?'The bracket, the score entry and the fixtures for this event':ownNames.length>1?ownNames.join(' · ')+' — only their matches: round, opponent, court and time, and the result once it is played':'Only your matches: round, opponent, court and time, and the result once it is played'}</small></h3>
    <DrawPanel tournamentId={t.id} tournamentName={t.name} format={t.format} sport={t.sport} canManage={canManage} bare onChanged={()=>setReloadTick(n=>n+1)}/>
   </div>
  </section>:null}

  {tab==='standings'?<section className="tour-page-card"><div className="tour-page-card-head"><h2>Standings</h2><span className="tour-page-counts">{results?.format?fmt(results.format):'No draw yet'}</span></div>
   {!results?<Empty title="No standings yet" copy="Standings are calculated from played matches. Generate the draw, then record results."/>:
    results.format==='round_robin'?
     <StandingTable rows={results.standings||[]}/>
    :results.format==='groups_elimination'?
     <div className="tour-ws-groups">{(results.groups||[]).map(g=><div key={g.group}><h3>Group {g.group}</h3><StandingTable rows={g.rows}/></div>)}</div>
    :<div className="tour-ws-knockout"><p className="live-muted">A knockout event has no table. The bracket decides who advances; the winner is the champion.</p>{results.champion?<p className="tour-ws-champion">Champion: <b>{results.champion}</b></p>:null}</div>}
  </section>:null}

  {sheetMatch&&<AppDialog title={`${sheetMatch.player_a_name||'To be decided'} vs ${sheetMatch.player_b_name||'To be decided'}`} heading={<MatchSheetHead bestOf={cats.find(c=>c.id===cat)?.best_of??null} match={sheetMatch} lastRound={totalRounds} sport={t.sport} tournament={t.name}/>} onClose={()=>setSheetMatch(null)}>
   <MatchSheet bestOf={cats.find(c=>c.id===cat)?.best_of??null} match={sheetMatch} lastRound={totalRounds} sport={t.sport} tournament={t.name}/>
  </AppDialog>}
  {tab==='results'?<section className="tour-page-card"><div className="tour-page-card-head"><h2>All results</h2><span className="tour-page-counts">{allResults.length} played</span></div>
   {!allResults.length?<Empty title="No results recorded" copy="Every completed match appears here with its score, in reverse round order."/>:
    <div className="tour-page-table"><table><thead><tr><th>Round</th><th>Match</th><th>Score</th><th>Winner</th></tr></thead><tbody>{allResults.map((m,i)=><tr key={i} className="row-open" onClick={()=>setSheetMatch(m)}><td>{roundLabel(m.round)}</td><td>{m.player_a_name||'—'} v {m.player_b_name||'—'}</td><td>{m.sets?.length?m.sets.map(s=>`${s.a}–${s.b}`).join(' '):`${m.score_a??''}–${m.score_b??''}`}</td><th>{m.winner_name||'—'}{m.result_type&&m.result_type!=='played'?<small>{m.result_type}</small>:null}</th></tr>)}</tbody></table></div>}
  </section>:null}

  {tab==='statistics'?<section className="tour-page-card"><div className="tour-page-card-head"><h2>Statistics</h2><span className="tour-page-counts">read from {allResults.length} played matches</span></div>
   {!stats.length?<Empty title="Nothing to count yet" copy="Statistics are built from recorded results: matches played, won and lost, and points for and against."/>:
    <div className="tour-page-table"><table><thead><tr><th>Player</th><th>P</th><th>W</th><th>L</th><th>Points for</th><th>Points against</th><th>Diff</th></tr></thead><tbody>{stats.map(s=><tr key={s.name}><th>{s.name}</th><td>{s.played}</td><td>{s.won}</td><td>{s.lost}</td><td>{s.pointsFor}</td><td>{s.pointsAgainst}</td><td>{s.pointsFor-s.pointsAgainst>0?'+':''}{s.pointsFor-s.pointsAgainst}</td></tr>)}</tbody></table></div>}
  </section>:null}

  {tab==='gallery'?<GalleryPanel tournamentId={t.id} canManage={canManage} courts={courts.map((c,i)=>({id:String(i),name:c}))} onCount={setMediaCount}/>:null}
  {tab==='streams'?<StreamsPanel tournamentId={t.id} canManage={canManage} courts={courts.map((c,i)=>({id:String(i),name:c}))} onCount={setStreamCount}/>:null}

  {tab==='finances'?<FinancesPanel tournamentId={t.id} canManage={canManage} onTotals={setTotals}/>:null}

  {tab==='settings'?<section className="tour-page-card"><div className="tour-page-card-head"><h2>Settings</h2><span className="tour-page-counts">one hub for everything this event owns</span></div>
   <div className="tour-ws-settings">
    <SettingsCard title="Information" note="Name, dates, venue, description and the public page" state="Open" action={canManage?{label:'Edit details',run:onEdit}:undefined}/>
    <SettingsCard title="Categories" note={cats.length?`${plural(cats.length,'category','categories')}, each with its own event type and fee`:'No categories yet'} state={cats.length?'Open':'Empty'}/>
    <SettingsCard title="Venues" note={courts.length?`${courts.length} courts across this event's venues`:'Venues and their courts, with the table count the schedule uses'} state={courts.length?'Open':'Empty'}/>
    <SettingsCard title="Payments" note={t.entry_fee_paise?`Entry fee ${inr(t.entry_fee_paise)}, test mode`:'Free entry'} state="Open"/>
    <SettingsCard title="Roles" note={staffCount?`${staffCount} ${staffCount===1?'person helps':'people help'} run this event`:'Co-organisers and umpires per table'} state={staffCount?'Open':'Empty'}/>
    <SettingsCard title="Branding" note={brandNote} state="Open"/>
    <SettingsCard title="Sponsors" note={sponsorCount?`${sponsorCount} ${sponsorCount===1?"sponsor":"sponsors"} on this event`:"Sponsor logos and their placement"} state={sponsorCount?"Open":"Empty"}/>
    <SettingsCard title="Plan and payments" note="This tournament is free to run; academy plans live in the partner workspace" state="Open"/>
    <SettingsCard title="More options" note={optionNote} state="Open"/>
   </div>
   <VenuesPanel tournamentId={t.id} canManage={canManage} onCourts={setCourts}/>
   <StaffPanel tournamentId={t.id} canManage={canManage} onCount={setStaffCount}/>
   <OptionsPanel tournamentId={t.id} canManage={canManage} onNote={setOptionNote}/>
   <BrandingPanel tournamentId={t.id} canManage={canManage} onNote={setBrandNote}/>
   <SponsorsPanel tournamentId={t.id} canManage={canManage} onCount={setSponsorCount}/>
  </section>:null}
 </div>;
}

function machesNext(matches:Match[]):Match|null{
 const open=matches.filter(m=>m.status==='scheduled'&&m.player_a_name&&m.player_b_name);
 if(!open.length)return null;
 return open.sort((a,b)=>(a.scheduled_at?Date.parse(a.scheduled_at):Infinity)-(b.scheduled_at?Date.parse(b.scheduled_at):Infinity)||a.round-b.round||a.position-b.position)[0];
}

function StandingTable({rows}:{rows:Standing[]}){
 if(!rows.length)return <p className="live-muted">No played matches in this group yet.</p>;
 return <div className="tour-page-table"><table><thead><tr><th>#</th><th>Player</th><th>P</th><th>W</th><th>D</th><th>L</th><th>Pts</th><th>For</th><th>Against</th></tr></thead><tbody>{rows.map((r,i)=><tr key={r.player_id}><td>{i+1}</td><th>{r.name}</th><td>{r.played}</td><td>{r.won}</td><td>{r.drawn}</td><td>{r.lost}</td><td><b>{r.points}</b></td><td>{r.points_for}</td><td>{r.points_against}</td></tr>)}</tbody></table></div>;
}

function SettingsCard({title,note,state,action}:{title:string;note:string;state:string;action?:{label:string;run:()=>void}}){
 const done=state==='Open'||state==='Empty';
 return <div className={'tour-ws-setting'+(done?'':' is-pending')}>
  <div><b>{title}</b><span>{note}</span></div>
  <div className="tour-ws-setting-side">{action?<button type="button" className="live-secondary" onClick={action.run}>{action.label}</button>:<span className={'ui-chip '+(done?'green':'amber')}>{state}</span>}</div>
 </div>;
}
