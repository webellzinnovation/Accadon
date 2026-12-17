import {useId,useState} from 'react';
import {plural} from './plural';
import {KitSelect} from './KitPickers';
import {AppDialog} from './AppDialog';
import {PublicDraw,type DrawMatch} from './PublicDraw';
import {groupRows,tournamentDraws,type DemoMatch} from './config/tournamentDemo';

/* One compact two-row match card, the public page's own density: a single meta
   line (id, stage, allocation), two entrant rows with the match score and the
   game scores, then one status line with the demo marker kept apart from it. */
function matchContext(match:DemoMatch){
 return match.context.split(/\s*·\s*/).flatMap(part=>{
  if(match.state==='Certified'&&/^(certified|completed)$/i.test(part))return [];
  if(match.state==='Scheduled'&&/^not started$/i.test(part))return [];
  const context=match.state==='In progress'?part.replace(/(?:^|\s+)in progress$/i,'').trim():part;
  return context?[context]:[];
 }).join(' · ');
}
const chipClass=(s:DemoMatch['state'])=>s==='Certified'?'td-chip td-chip--done':'td-chip td-chip--todo';

function WttRow({name,score,games,side,win,live}:{name:string;score?:string;games?:number[][];side:0|1;win:boolean;live:boolean}){
 return <div className={`wttx-row${win?' win':''}`}>
  <span className="p"><b>{name}</b></span>
  <span className={`gw${games?'':' wide'}`}>{score??'—'}</span>
  {games&&<span className="gs">{games.map((g,i)=><b key={i} className={!live||i<games.length-1?(g[side]>g[1-side]?'gwin':undefined):undefined}>{g[side]}</b>)}</span>}
 </div>;
}

export function WttMatch({match,stage=false}:{match:DemoMatch;stage?:boolean}){
 const [open,setOpen]=useState(false);
 const aWin=!!match.winner&&match.winner===match.a;
 const bWin=!!match.winner&&match.winner===match.b;
 const live=match.state==='In progress';
 const context=matchContext(match);
 return <article className={`competition-match wttx-match demo-match state-${match.state.split(' ')[0].toLowerCase()}${live?' demo-match-live':''}`}>
  <div className="wttx-meta demo-match-meta"><span><b>{match.id}</b>{stage&&<> · {match.stage}</>}</span><span>{match.allocation}</span></div>
  <div className="wttx-rows">
   <WttRow name={match.a} score={match.score?.[0]} games={match.games} side={0} win={aWin} live={live}/>
   <WttRow name={match.b} score={match.score?.[1]} games={match.games} side={1} win={bWin} live={live}/>
  </div>
  <div className="wttx-foot demo-match-foot">
   <span className="demo-match-state"><b className={chipClass(match.state)}>{match.state}</b>{context&&<span> · {context}</span>}</span>
   <span className="td-chip td-chip--todo demo-marker">Demo</span>
  </div>
  <div className="demo-match-actions"><button type="button" className="demo-mc" aria-haspopup="dialog" onClick={()=>setOpen(true)}>Match centre <span aria-hidden="true">&#8594;</span></button></div>
  {open&&<AppDialog title={`${match.id} · ${match.stage}`} onClose={()=>setOpen(false)}><WttMatch match={match}/></AppDialog>}
 </article>;
}

export function AllTournamentMatches({selected}:{selected:number}){
 const draw=tournamentDraws[selected];const searchId=useId();const [state,setState]=useState('All states');const [search,setSearch]=useState('');
 const matches=draw.matches.filter(m=>(state==='All states'||m.state===state)&&`${m.a} ${m.b} ${m.id} ${m.stage} ${m.allocation}`.toLowerCase().includes(search.toLowerCase()));
 const stages:string[]=[];for(const m of matches)if(!stages.includes(m.stage))stages.push(m.stage);
 return <section className="competition-all"><div className="competition-section-heading"><div><h3>All category matches</h3><p>{plural(draw.matches.length,'fixture')} in total · Completed, in progress and scheduled · Fictional draw</p></div><span>{draw.format}</span></div><div className="competition-filter"><KitSelect label="Match state" value={state} options={['All states','Certified','Submitted / unverified','In progress','Scheduled']} onChange={setState}/><div className="demo-match-search kit-select-field"><label htmlFor={searchId}>Player, pair, team, match or allocation</label><input id={searchId} className="fld" type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search this category"/></div></div><p className="competition-count" role="status">Showing {matches.length} of {draw.matches.length} matches</p>{stages.map(st=><section className="pub-t-round demo-stage" key={st}><h4 className="wttx-round">{st}</h4><div className="pub-t-grid2">{matches.filter(m=>m.stage===st).map(m=><WttMatch key={m.id} match={m}/>)}</div></section>)}{!matches.length&&<div className="tour-empty"><h3>No matching matches.</h3><button onClick={()=>{setState('All states');setSearch('')}}>Clear match filters</button></div>}</section>;
}

/* The demo draw is the public draw: the same bracket component, the same group
   table (Player / W-L / Points with the qualifying rows lit) and the same
   strings for state and allocation. */
const asNumber=(v?:string)=>/^\d+$/.test(v||'')?Number(v):null;
const stateOf=(m:DemoMatch)=>m.state==='Certified'?'completed':m.state==='In progress'?'live':m.state==='Submitted / unverified'?'unverified':'scheduled';

export function TournamentDraw({selected}:{selected:number}){
 const draw=tournamentDraws[selected];
 const [openMatch,setOpenMatch]=useState<DemoMatch|null>(null);
 const kMatches=draw.matches.filter(m=>!m.group);
 const rounds=Array.from(new Set(kMatches.map(m=>m.stage)));
 const qualify=rounds.length>0&&draw.groups.length>0?2:0;
 const cols=rounds.map((name,ri)=>({name,cards:kMatches.filter(m=>m.stage===name).map((m,pi):DrawMatch=>({
  round:ri+1,position:pi+1,status:stateOf(m),
  score_a:asNumber(m.score?.[0]),score_b:asNumber(m.score?.[1]),
  sets:m.games?m.games.map(g=>({a:g[0],b:g[1]})):null,
  result_type:'normal',scheduled_at:null,court:m.allocation,group_label:null,
  player_a_name:m.a,player_b_name:m.b,winner_name:m.winner??null}))}));
 const openDemo=(dm:DrawMatch)=>{const found=kMatches.find(m=>m.a===dm.player_a_name&&m.b===dm.player_b_name&&m.stage===rounds[dm.round-1]);if(found)setOpenMatch(found)};
 return <section className="competition-draw">
  <div className="competition-section-heading"><div><h3>{draw.format}</h3><p>Defined fictional event structure. Not a federation-approved template.</p></div><span>{plural(draw.matches.length,'fixture')} · {plural(draw.groups.reduce((n,g)=>n+g.entrants.length,0)||8,'entrant')}</span></div>
  <p className="pub-t-note demo-rule"><b>Format &amp; advancement.</b> {draw.qualification} {draw.note}</p>
  {draw.groups.length>0&&<><h4 className="competition-stage-title">Stage 1 / Round-robin standings</h4><div className="competition-groups">{draw.groups.map(g=>{
   const rows=groupRows(draw,g);
   return <section className="grp demo-standing" key={g.name} aria-label={`${g.name} standings`}>
    <header className="grp-head"><h3 className="grp-title">{g.name}</h3><span className="td-chip td-chip--done"><i/>{qualify>0?`Top ${qualify} advance`:'Certified results only'}</span></header>
    <div className="ds-gs-head"><span>Entrant</span><span>W-L</span><span>Points</span></div>
    {rows.map((r,i)=>{const tied=rows.filter(v=>v.points===r.points).length>1;const qualified=qualify>0&&i<qualify&&!tied;return <div className={`ds-gs-row${qualified?' is-lead is-q':''}`} key={r.name}>
     <span className="ds-gs-name"><i className="ds-gs-rk">{tied?'=':''}{i+1}</i><span className="ds-gs-nm">{r.name}</span>{qualified?<span className="td-chip td-chip--todo td-chip--qual">Qualified</span>:null}</span>
     <span className="ds-gs-wl">{r.wins}-{r.losses}</span>
     <span className="ds-gs-pts">{r.points}</span>
    </div>})}
    <p className="pub-t-note demo-standing-note">{plural(g.entrants.length,'entrant')} · {plural(g.entrants.length*(g.entrants.length-1)/2,'fixture')} · Certified results only. In-progress and unverified results do not change this table.{rows.some((r,i)=>rows.filter(v=>v.points===r.points).length>1)?' Tied positions need an approved sport-specific tie-break.':''}</p>
   </section>})}</div></>}
  {rounds.length>0?<><h4 className="competition-stage-title">{draw.groups.length?'Stage 2 / ':''}Single elimination</h4><PublicDraw rounds={cols} onOpenMatch={openDemo} finalCrest={false} stateNote={m=><span className={`td-chip ${m.status==='completed'?'td-chip--done':'td-chip--todo'}`}>{m.status==='completed'?'Certified':m.status==='live'?'In progress':m.status==='unverified'?'Unverified':'Scheduled'}</span>}/><p className="pub-t-note demo-rule">Every card names the match that feeds it and where the winner goes. Unverified results never fill a qualifier slot. No third-place match or hidden placement matches.</p></>:<p className="pub-t-note demo-rule"><b>League only. No knockout stage.</b> All six league fixtures are in Matches. The completed league standings determine the champion under the approved event rules.</p>}
  {openMatch&&<AppDialog title={`${openMatch.id} · ${openMatch.stage}`} onClose={()=>setOpenMatch(null)}><WttMatch match={openMatch}/></AppDialog>}
 </section>;
}

export function TournamentEntrants({selected}:{selected:number}){const d=tournamentDraws[selected];const names=d.groups.length?d.groups.flatMap(g=>g.entrants):Array.from(new Set(d.matches.filter(m=>m.stage==='Quarter-finals').flatMap(m=>[m.a,m.b])));return <div className="tour-players"><p>All {names.length} fictional category entrants. Rating and affiliation not supplied.</p>{names.map((n,i)=><article key={n}><span className="academy-avatar">{String(i+1).padStart(2,'0')}</span><div><h3>{n}</h3><p>{selected===1||selected===4?'Doubles pair':selected===2||selected===3?'Team':'Singles player'} · Fictional entrant</p></div></article>)}</div>}

export function TournamentResults({selected}:{selected:number}){const draw=tournamentDraws[selected];const certified=draw.matches.filter(m=>m.state==='Certified');const stages=Array.from(new Set(certified.map(m=>m.stage)));return <section><div className="competition-section-heading"><div><h3>Certified demo results</h3><p>{certified.length} completed fictional results. Submitted and in-progress scores are excluded.</p></div></div>{stages.map(st=><section className="pub-t-round demo-stage" key={st}><h4 className="wttx-round">{st}</h4><div className="pub-t-grid2">{certified.filter(m=>m.stage===st).map(m=><WttMatch key={m.id} match={m}/>)}</div></section>)}</section>}
