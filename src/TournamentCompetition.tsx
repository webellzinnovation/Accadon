import {useState} from 'react';
import {plural} from './plural';
import {KitSelect} from './KitPickers';
import {WttBracket,wttInitials} from './components/WttBracket';
import {groupRows,tournamentDraws,type DemoMatch} from './config/tournamentDemo';

const stateChip=(s:DemoMatch['state'])=>s==='Certified'?'g':s==='Scheduled'?'s':'a';

function WttRow({name,score,games,side,win,live,avatar}:{name:string;score?:string;games?:number[][];side:0|1;win:boolean;live:boolean;avatar?:string}){
 return <div className={`wttx-row${win?' win':''}${avatar!==undefined?' has-ava':''}`}>
  {avatar!==undefined&&<span className={`wttx-ava${avatar==='–'?' tbd':''}`}>{avatar}</span>}
  <span className="p"><b>{name}</b></span>
  <span className={`gw${games?'':' wide'}`}>{score??'—'}</span>
  {games&&<span className="gs">{games.map((g,i)=><b key={i} className={!live||i<games.length-1?(g[side]>g[1-side]?'gwin':undefined):undefined}>{g[side]}</b>)}</span>}
 </div>;
}

/* Compact bracket card: two dense rows, avatar slots, winner score in bold
   orange. Schedule/context line sits under the card, and Match Centre opens
   the full detail (score by game, state, allocation, advancement) inline. */
function BracketMatch({match}:{match:DemoMatch}){
 const [open,setOpen]=useState(false);
 const aWin=!!match.winner&&match.winner===match.a;
 const bWin=!!match.winner&&match.winner===match.b;
 return <>
  <article className={`competition-match wttx-match brk state-${match.state.split(' ')[0].toLowerCase()}`}>
   <div className="wttx-rows">
    <WttRow avatar={wttInitials(match.a)} name={match.a} score={match.score?.[0]} side={0} win={aWin} live={false}/>
    <WttRow avatar={wttInitials(match.b)} name={match.b} score={match.score?.[1]} side={1} win={bWin} live={false}/>
   </div>
   {open&&<div className="wttx-mc-detail">
    <div className="wttx-meta"><span><b>{match.id}</b> · {match.stage}</span><span>{match.allocation}</span></div>
    {match.games&&<div className="wttx-games">Games: {match.games.map((g,i)=><span key={i}>{g[0]}–{g[1]}{match.state==='In progress'&&i===match.games!.length-1?' (live)':''}</span>)}</div>}
    <div className="wttx-foot"><span className={`wttx-chip ${stateChip(match.state)}`}>{match.state} · Demo</span><span>{match.context}</span></div>
    {match.feeds&&<div className="wttx-feeds">{match.feeds}</div>}
   </div>}
  </article>
  <div className="wttx-sched"><span>{match.allocation}{match.state==='In progress'?` · Live, ${match.context}`:''}</span><button type="button" className="wttx-mc" aria-expanded={open} onClick={()=>setOpen(o=>!o)}>{open?'Close detail':'Match Centre'}</button></div>
 </>;
}

function WttMatch({match}:{match:DemoMatch}){
 const aWin=!!match.winner&&match.winner===match.a;
 const bWin=!!match.winner&&match.winner===match.b;
 return <article className={`competition-match wttx-match state-${match.state.split(' ')[0].toLowerCase()}`}>
  <div className="wttx-meta"><span><b>{match.id}</b> · {match.stage}</span><span>{match.allocation}</span></div>
  <div className="wttx-rows">
   <WttRow name={match.a} score={match.score?.[0]} games={match.games} side={0} win={aWin} live={match.state==='In progress'}/>
   <WttRow name={match.b} score={match.score?.[1]} games={match.games} side={1} win={bWin} live={match.state==='In progress'}/>
  </div>
  <div className="wttx-foot"><span className={`wttx-chip ${stateChip(match.state)}`}>{match.state} · Demo</span><span>{match.context}</span></div>
  {match.feeds&&<div className="wttx-feeds">{match.feeds}</div>}
 </article>;
}

export function AllTournamentMatches({selected}:{selected:number}){
 const draw=tournamentDraws[selected];const [state,setState]=useState('All states');const [search,setSearch]=useState('');
 const matches=draw.matches.filter(m=>(state==='All states'||m.state===state)&&`${m.a} ${m.b} ${m.id} ${m.stage} ${m.allocation}`.toLowerCase().includes(search.toLowerCase()));
 const stages:string[]=[];for(const m of matches)if(!stages.includes(m.stage))stages.push(m.stage);
 return <section className="competition-all"><div className="competition-section-heading"><div><h3>All category matches</h3><p>{plural(draw.matches.length,'fixture')} in total · Completed, in progress and scheduled · Fictional draw</p></div><span>{draw.format}</span></div><div className="competition-filter"><KitSelect label="Match state" value={state} options={['All states','Certified','Submitted / unverified','In progress','Scheduled']} onChange={setState}/><label>Player, pair, team, match or allocation<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search this category"/></label></div><p className="competition-count" role="status">Showing {matches.length} of {draw.matches.length} matches</p><div className="competition-match-grid wttx-list">{stages.map(st=><div className="wttx-stage" key={st}><h4 className="wttx-round">{st}</h4>{matches.filter(m=>m.stage===st).map(m=><WttMatch key={m.id} match={m}/>)}</div>)}</div>{!matches.length&&<div className="tour-empty"><h3>No matching matches.</h3><button onClick={()=>{setState('All states');setSearch('')}}>Clear match filters</button></div>}</section>;
}

export function TournamentDraw({selected}:{selected:number}){
 const draw=tournamentDraws[selected];const rounds=Array.from(new Set(draw.matches.filter(m=>!m.group).map(m=>m.stage)));const [round,setRound]=useState(rounds[0]||'');
 const active=rounds.includes(round)?round:rounds[0];
 const hasKnockout=rounds.length>0;
 const qualify=hasKnockout&&draw.groups.length>0?2:0;
 return <section className="competition-draw"><div className="competition-section-heading"><div><h3>{draw.format}</h3><p>Defined fictional event structure. Not a federation-approved template.</p></div><span>{plural(draw.matches.length,'fixture')} · {plural(draw.groups.reduce((n,g)=>n+g.entrants.length,0)||8,'entrant')}</span></div><div className="competition-rule-note"><b>Format & advancement</b><p>{draw.qualification}</p><p>{draw.note}</p></div>{draw.groups.length>0&&<><h4 className="competition-stage-title">Stage 1 / Round-robin standings</h4><div className="competition-groups">{draw.groups.map(g=>{const rows=groupRows(draw,g);return <article className="competition-group wttx-group" key={g.name}><h4>{g.name}</h4><p>{plural(g.entrants.length,'entrant')} · {plural(g.entrants.length*(g.entrants.length-1)/2,'fixture')} · Certified results only</p><div className="wttx-table-scroll"><table><caption>{g.name} standings</caption><thead><tr><th>#</th><th>Entrant</th><th>P</th><th>W</th>{selected===2&&<th>D</th>}<th>L</th><th>Pts</th></tr></thead><tbody>{rows.map((r,i)=>{const tied=rows.filter(v=>v.points===r.points).length>1;const rank=rows.findIndex(v=>v.points===r.points)+1;return <tr key={r.name} className={qualify>0&&rank<=qualify?'q':undefined}><td>{tied?'=':''}{rank}</td><th>{r.name}{tied&&<small>Tie-break unresolved</small>}</th><td>{r.played}</td><td>{r.wins}</td>{selected===2&&<td>{r.draws}</td>}<td>{r.losses}</td><td className="pts">{r.points}</td></tr>})}</tbody></table></div>{qualify>0&&<p className="wttx-qualify-note">Top {qualify} qualify for the knockout.</p>}<p>In-progress and unverified results do not change this table.</p></article>})}</div></>}
 {hasKnockout?<><h4 className="competition-stage-title">{draw.groups.length?'Stage 2 / ':''}Single elimination</h4><div className="competition-round-nav" role="group" aria-label="Knockout round">{rounds.map(r=><button key={r} aria-pressed={active===r} onClick={()=>{setRound(r);document.getElementById(`wttx-round-${r.replace(/\W+/g,'-')}`)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest',inline:'nearest'})}}>{r}</button>)}</div><p className="competition-mobile-hint">Scroll sideways to follow the bracket → each card names its feeder match and next destination.</p><WttBracket activeRound={active} rounds={rounds.map(r=>({name:r,cards:draw.matches.filter(m=>!m.group&&m.stage===r).map(m=>({key:m.id,hot:m.state==='Certified'&&!!m.winner,node:<BracketMatch match={m}/>}))}))}/><p className="competition-rule-note">All winner destinations are shown on the cards. Unverified results never fill a qualifier slot. No third-place match or hidden placement matches.</p></>:<div className="competition-rule-note"><b>League only. No knockout stage.</b><p>All six league fixtures are in Matches. The completed league standings determine the champion under the approved event rules.</p></div>}
 </section>;
}

export function TournamentEntrants({selected}:{selected:number}){const d=tournamentDraws[selected];const names=d.groups.length?d.groups.flatMap(g=>g.entrants):Array.from(new Set(d.matches.filter(m=>m.stage==='Quarter-finals').flatMap(m=>[m.a,m.b])));return <div className="tour-players"><p>All {names.length} fictional category entrants. Rating and affiliation not supplied.</p>{names.map((n,i)=><article key={n}><span className="academy-avatar">{String(i+1).padStart(2,'0')}</span><div><h3>{n}</h3><p>{selected===1||selected===4?'Doubles pair':selected===2||selected===3?'Team':'Singles player'} · Fictional entrant</p></div></article>)}</div>}

export function TournamentResults({selected}:{selected:number}){const draw=tournamentDraws[selected];const certified=draw.matches.filter(m=>m.state==='Certified');return <section><div className="competition-section-heading"><div><h3>Certified demo results</h3><p>{certified.length} completed fictional results. Submitted and in-progress scores are excluded.</p></div></div><div className="competition-match-grid wttx-list">{certified.map(m=><WttMatch key={m.id} match={m}/>)}</div></section>}
