import {useEffect,useState} from 'react';
import {KitIcon} from './KitIcon';
import {WttBracket,wttInitials} from './components/WttBracket';

type PMatch={round:number;position:number;status:string;score_a:number|null;score_b:number|null;sets:{a:number;b:number}[]|null;result_type:string;scheduled_at:string|null;court:string;player_a_name:string|null;player_b_name:string|null;winner_name:string|null};
type PStanding={name:string;played:number;won:number;drawn:number;lost:number;points:number};
type PData={tournament:{id:string;name:string;sport:string;format:string;status:string;venue:string;starts_on:string|null;entry_scope:'open'|'club';organizer_name:string;city:string|null};drawn:boolean;format:string;matches:PMatch[];standings:PStanding[]|null;champion:string|null};

const sportName=(id:string)=>({table_tennis:'Table tennis',badminton:'Badminton',football:'Football',cricket:'Cricket',pickleball:'Pickleball'} as Record<string,string>)[id]||id.replaceAll('_',' ');
const fmt=(f:string)=>f.replaceAll('_',' ');
const stateChip=(s:string)=>s==='completed'?'g':s==='scheduled'?'s':'a';
const stateLabel=(s:string)=>s==='completed'?'Completed':s==='scheduled'?'Scheduled':s==='bye'?'Bye':s;
const resultLabel=(m:PMatch)=>m.status==='completed'?(m.result_type==='walkover'?'Walkover':m.result_type==='retired'?'Retired':'Completed'):stateLabel(m.status);
function GameScores({sets,side,win}:{sets:{a:number;b:number}[]|null;side:0|1;win:boolean}){if(!sets||!sets.length)return null;return <span className="gs">{sets.map((g,i)=><b key={i} className={(side===0?g.a:g.b)>(side===0?g.b:g.a)?'gwin':undefined}>{side===0?g.a:g.b}</b>)}</span>}
const schedLine=(m:PMatch)=>{if(!m.scheduled_at&&!m.court)return'';const when=m.scheduled_at?new Date(m.scheduled_at).toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'';return [when,m.court||''].filter(Boolean).join(' · ')};
const advanceNote=(m:PMatch)=>{if(!m.winner_name)return'';if(m.result_type==='walkover')return`${m.winner_name} advances on a walkover`;if(m.result_type==='retired')return`${m.winner_name} advances - opponent retired`;return`${m.winner_name} advances`};

const matchPrefix=(format:string,maxRound:number,m:PMatch)=>format==='single_elimination'?(m.round===maxRound?'F':m.round===maxRound-1?'SF':m.round===maxRound-2?'QF':`R${2**(maxRound-m.round+1)}`):'M';

function PubMatch({m,format,maxRound}:{m:PMatch;format:string;maxRound:number}){
 const aWin=!!m.winner_name&&m.winner_name===m.player_a_name;
 const bWin=!!m.winner_name&&m.winner_name===m.player_b_name;
 const label=`${matchPrefix(format,maxRound,m)}${m.position}`;
 return <article className="competition-match wttx-match">
  <div className="wttx-meta"><span><b>{label}</b></span><span>{m.status==='bye'?'Automatic advance':''}</span></div>
  <div className="wttx-rows">
   <div className={`wttx-row${aWin?' win':''}`}><span className="p"><b>{m.player_a_name||'To be decided'}</b></span><span className="gw">{m.score_a??'—'}</span><GameScores sets={m.sets} side={0} win={aWin}/></div>
   <div className={`wttx-row${bWin?' win':''}`}><span className="p"><b>{m.player_b_name||(m.status==='bye'?'Bye':'To be decided')}</b></span><span className="gw">{m.score_b??'—'}</span><GameScores sets={m.sets} side={1} win={bWin}/></div>
  </div>
  {schedLine(m)&&<div className="wttx-meta"><span>{schedLine(m)}</span></div>}
  <div className="wttx-foot"><span className={`wttx-chip ${stateChip(m.status)}`}>{resultLabel(m)}</span><span>{format==='single_elimination'?advanceNote(m):''}</span></div>
 </article>;
}

/* Compact bracket card for the public draw: two dense rows with avatar
   slots, winner score in bold orange, status line under the card. */
function PubBracketCard({m,label}:{m:PMatch;label:string}){
 const aWin=!!m.winner_name&&m.winner_name===m.player_a_name;
 const bWin=!!m.winner_name&&m.winner_name===m.player_b_name;
 return <>
  <article className="competition-match wttx-match brk">
   <div className="wttx-rows">
    <div className={`wttx-row has-ava${aWin?' win':''}`}><span className={`wttx-ava${m.player_a_name?'':' tbd'}`}>{m.player_a_name?wttInitials(m.player_a_name):'–'}</span><span className="p"><b>{m.player_a_name||'To be decided'}</b></span><span className="gw">{m.score_a??'—'}</span><GameScores sets={m.sets} side={0} win={aWin}/></div>
    <div className={`wttx-row has-ava${bWin?' win':''}`}><span className={`wttx-ava${m.player_b_name?'':' tbd'}`}>{m.player_b_name?wttInitials(m.player_b_name):'–'}</span><span className="p"><b>{m.player_b_name||(m.status==='bye'?'Bye':'To be decided')}</b></span><span className="gw">{m.score_b??'—'}</span><GameScores sets={m.sets} side={1} win={bWin}/></div>
   </div>
  </article>
  <div className="wttx-sched"><span>{label} · {resultLabel(m)}{schedLine(m)?` · ${schedLine(m)}`:''}</span><span>{m.status==='bye'?'Automatic advance':''}</span></div>
 </>;
}

export function PublicTournament({id}:{id:string}){
 const [data,setData]=useState<PData|null>(null);
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(true);
 const [tab,setTab]=useState<'matches'|'draw'>('matches');
 useEffect(()=>{let off=false;(async()=>{try{
  const r=await fetch(`${import.meta.env.BASE_URL}api/live/public/tournaments/${id}`);
  if(!r.ok)throw new Error(r.status===404?'not-found':'load-failed');
  const d=await r.json();if(!off){setData(d);setTab(d.format==='round_robin'?'matches':'draw')}
 }catch(e){if(!off)setError((e as Error).message)}finally{if(!off)setLoading(false)}})();return()=>{off=true}},[id]);
 if(loading)return <main className="simple-page pub-t"><p role="status">Loading tournament…</p></main>;
 if(error||!data)return <main className="simple-page pub-t"><div className="eyebrow">TOURNAMENT</div><h1>This tournament page<br/><em>is not available.</em></h1><p>The event may be unpublished, cancelled, or the link may be wrong. Public pages appear once the organizer publishes the tournament.</p><a className="button primary" href={import.meta.env.BASE_URL}>Explore Accadon ↗</a></main>;
 const t=data.tournament;
 const rounds=[...new Set(data.matches.map(m=>m.round))].sort((a,b)=>a-b);
 const maxRound=rounds.length?rounds[rounds.length-1]:0;
 const roundName=(r:number)=>data.format==='single_elimination'?(r===maxRound?'Final':r===maxRound-1?'Semi-finals':r===maxRound-2?'Quarter-finals':`Round of ${2**(maxRound-r+1)}`):`Round ${r}`;
 return <main className="simple-page pub-t">
  <a className="secondary-link" href={import.meta.env.BASE_URL}>← Accadon tournaments</a>
  <header className="pub-t-head">
   <div>
    <div className="eyebrow">{t.status==='completed'?'TOURNAMENT RESULTS':'LIVE TOURNAMENT'}</div>
    <h1>{t.name}</h1>
    <p>{sportName(t.sport)} · {fmt(t.format)} · {t.organizer_name}{t.city?` · ${t.city}`:''}{t.venue?` · ${t.venue}`:''}{t.starts_on?` · Starts ${t.starts_on.slice(0,10)}`:''}</p>
   </div>
   <div className="pub-t-chips"><span className={`wttx-chip ${t.status==='completed'?'g':'a'}`}>{t.status==='completed'?'Completed':'Published'}</span>{t.entry_scope==='club'&&<span className="wttx-chip s">In-club event</span>}</div>
  </header>
  {data.champion&&<p className="live-success" role="status">Champion: <b>{data.champion}</b></p>}
  {!data.drawn?<div className="live-empty"><span>♜</span><h3>No draw published yet</h3><p>The organizer has published this tournament but has not generated the draw. Check back closer to the start date.</p></div>:<>
   <div className="tour-detail-tabs pub-t-tabs" role="tablist" aria-label="Tournament views">
    {data.format!=='round_robin'&&<button role="tab" aria-selected={tab==='draw'} onClick={()=>setTab('draw')}>Draw</button>}
    <button role="tab" aria-selected={tab==='matches'} onClick={()=>setTab('matches')}>{data.format==='round_robin'?'Matches & standings':'Matches'}</button>
   </div>
   {tab==='draw'&&data.format!=='round_robin'&&<WttBracket rounds={rounds.map(r=>({name:roundName(r),cards:data.matches.filter(m=>m.round===r).map(m=>({key:`${m.round}-${m.position}`,hot:!!m.winner_name,node:<PubBracketCard m={m} label={`${matchPrefix(data.format,maxRound,m)}${m.position}`}/>}))}))}/>}
   {tab==='matches'&&<>
    {data.standings&&<article className="competition-group wttx-group pub-t-standings"><h4>Standings</h4><div className="wttx-table-scroll"><table><thead><tr><th>#</th><th>Player</th><th>P</th><th>W</th><th>D</th><th>L</th><th>Pts</th></tr></thead><tbody>{data.standings.map((s,i)=><tr key={s.name}><td>{i+1}</td><th>{s.name}</th><td>{s.played}</td><td>{s.won}</td><td>{s.drawn}</td><td>{s.lost}</td><td className="pts">{s.points}</td></tr>)}</tbody></table></div><p>Completed matches only. The organizer certifies final standings.</p></article>}
    <div className="wttx-list">{rounds.map(r=><div className="wttx-stage" key={r}><h4 className="wttx-round">{roundName(r)}</h4>{data.matches.filter(m=>m.round===r).map(m=><PubMatch key={`${m.round}-${m.position}`} m={m} format={data.format} maxRound={maxRound}/>)}</div>)}</div>
   </>}
  </>}
  <p className="pub-t-foot">Public tournament page by Accadon. Entries and scoring are managed by the organizer; contact the academy for corrections.</p>
  <a className="button primary" href={import.meta.env.BASE_URL}>Run your own tournament <KitIcon name="arrow"/></a>
 </main>;
}
