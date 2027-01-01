import './public-brand.css';
import {SponsorStrip} from './SponsorStrip';
import {useEffect,useState} from 'react';
import {dateLabel as dLabel,dateRangeLabel} from './format-date';
import {setPublicPage} from './theme';
import {KitIcon} from './KitIcon';
import {wttInitials} from './components/WttBracket';
import {PublicDraw} from './PublicDraw';
import {MatchSheet,MatchSheetHead,formatState,type FormatState} from './MatchSheet';
import {AppDialog} from './AppDialog';
import {plural} from './plural';

type PMatch={round:number;position:number;status:string;score_a:number|null;score_b:number|null;sets:{a:number;b:number}[]|null;result_type:string;scheduled_at:string|null;court:string;group_label:string|null;player_a_name:string|null;player_b_name:string|null;winner_name:string|null;player_a_academy?:string|null;player_b_academy?:string|null;player_a_city?:string|null;player_b_city?:string|null;player_a_state?:string|null;player_b_state?:string|null;player_a_seed?:number|null;player_b_seed?:number|null};
type PStanding={name:string;played:number;won:number;drawn:number;lost:number;points:number};
type PGroup={group:string;rows:{name:string;played:number;won:number;drawn:number;lost:number;points:number;score_for:number;score_against:number;points_for:number;points_against:number}[]};
type PPrize={position:string;kind:string;amount_paise:number|null;image:string|null;note:string};
type PCat={best_of?:number|null;id:string;event_type:string;kind:string;label:string;gender:string|null;min_age:number|null;max_age:number|null;fee_paise:number;max_entries:number|null;format?:string|null;prizes?:PPrize[]};
type PData={tournament:{id:string;name:string;sport:string;format:string;status:string;venue:string;starts_on:string|null;ends_on:string|null;registration_opens:string|null;registration_closes:string|null;description:string;entry_fee_paise:number;entry_scope:'open'|'club';organizer_name:string;city:string|null;brand_primary:string;brand_accent:string;brand_logo:string|null};sponsors:{id:string;name:string;url:string;logo:string|null;placement:'header'|'footer'|'court'}[];media:{id:string;url:string;image:string|null;caption:string}[];streams:{id:string;label:string;url:string;state:'live'|'upcoming'|'offline'}[];categories:PCat[];tournament_prizes?:PPrize[];category_draws?:{category_id:string;format:string;event_type?:string;groups:PData['groups'];matches:PData['matches'];standings:PData['standings'];champion:PData['champion']}[];drawn:boolean;format:string;matches:PMatch[];standings:PStanding[]|null;groups:PGroup[]|null;champion:string|null};

const sportName=(id:string)=>({table_tennis:'Table tennis',badminton:'Badminton',football:'Football',cricket:'Cricket',pickleball:'Pickleball'} as Record<string,string>)[id]||id.replaceAll('_',' ');
const fmt=(f:string)=>f.replaceAll('_',' ');
const stateChip=(s:string)=>s==='completed'?'g':s==='scheduled'?'s':'a';
const stateLabel=(s:string)=>s==='completed'?'Completed':s==='scheduled'?'Scheduled':s==='bye'?'Bye':s;
const resultLabel=(m:PMatch)=>m.status==='completed'?(m.result_type==='walkover'?'Walkover':m.result_type==='retired'?'Retired':'Completed'):stateLabel(m.status);
function GameScores({sets,side,win}:{sets:{a:number;b:number}[]|null;side:0|1;win:boolean}){if(!sets||!sets.length)return null;return <span className="gs">{sets.map((g,i)=><b key={i} className={(side===0?g.a:g.b)>(side===0?g.b:g.a)?'gwin':undefined}>{side===0?g.a:g.b}</b>)}</span>}
const schedLine=(m:PMatch)=>{if(!m.scheduled_at&&!m.court)return'Date and court not set';const when=m.scheduled_at?new Date(m.scheduled_at).toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'';return [when,m.court||''].filter(Boolean).join(' · ')};
const advanceNote=(m:PMatch)=>{if(!m.winner_name)return'';if(m.result_type==='walkover')return`${m.winner_name} advances on a walkover`;if(m.result_type==='retired')return`${m.winner_name} advances - opponent retired`;return`${m.winner_name} advances`};

const inr=(p:number)=>`₹${(p/100).toLocaleString('en-IN')}`;
const regLine=(t:{registration_opens:string|null;registration_closes:string|null;starts_on:string|null})=>{
 const today=new Date().toISOString().slice(0,10);
 const iso10=(d:string)=>d.slice(0,10);
 if(t.registration_opens&&today<iso10(t.registration_opens))return `Registration opens ${dLabel(t.registration_opens)}${t.registration_closes?`, closes ${dLabel(t.registration_closes)}`:''}`;
 if(t.registration_closes&&today>iso10(t.registration_closes))return `Registration closed on ${dLabel(t.registration_closes)}`;
 if(t.registration_closes)return `Registration open - closes ${dLabel(t.registration_closes)}`;
 if(t.registration_opens)return 'Registration open';
 return ''};
/* Registration is open only between its own dates and only while the event has not
   started: a tournament that has begun is not taking entries whatever the stored
   flag says. */
const regOpen=(t:{registration_opens:string|null;registration_closes:string|null;starts_on:string|null})=>{
 const today=new Date().toISOString().slice(0,10);
 if(t.registration_opens&&today<t.registration_opens.slice(0,10))return false;
 if(t.registration_closes&&today>t.registration_closes.slice(0,10))return false;
 if(t.starts_on&&today>=t.starts_on.slice(0,10))return false;
 return true};
/* The state of the draw's final, which outranks the stored tournament status:
   an event whose final is live is a live event, not a completed one. */
const finalStateOf=(d:{matches:{round:number;status:string;winner_name?:string|null;sets?:{a:number;b:number}[]|null;score_a?:number|null;score_b?:number|null}[];best_of?:number|null}):FormatState|null=>{
 if(!d.matches.length)return null;
 const last=Math.max(...d.matches.map(m=>m.round));
 const final=d.matches.find(m=>m.round===last);
 return final?formatState(final as never,d.best_of??null):null;
};

/* Where the event actually is, from its dates and its draw. */
const phaseOf=(t:{status:string;starts_on:string|null;ends_on:string|null;registration_opens:string|null;registration_closes:string|null},drawn:boolean,finalState?:FormatState|null)=>{
 const today=new Date().toISOString().slice(0,10);
 /* the draw outranks the stored status: a final that is live or unplayed means
    the event is not complete, whatever the record says */
 if(finalState==='live')return 'running';
 if(finalState==='full-time')return 'completed';
 if(finalState==='not-played')return drawn?'running':'closed';
 if(t.status==='completed'||(t.ends_on&&today>t.ends_on.slice(0,10)))return 'completed';
 if(t.starts_on&&today>=t.starts_on.slice(0,10))return drawn?'running':'running';
 if(regOpen(t))return 'open';
 if(t.registration_opens&&today<t.registration_opens.slice(0,10))return 'upcoming';
 return 'closed'};
const FORMAT_NAMES:Record<string,string>={round_robin:'Round robin',single_elimination:'Single elimination',groups_elimination:'Groups + elimination',double_elimination:'Double elimination',swiss:'Swiss',league_playoffs:'League + playoffs'};
const POSITION_NAMES:Record<string,string>={winner:'Winner',runner_up:'Runner-up',semi_finalist:'Semi-finalist',quarter_finalist:'Quarter-finalist',participation:'Participation',other:'Prize'};
const prizeText=(p:PPrize)=>p.kind==='cash'?inr(p.amount_paise||0):p.kind==='cup'?'Cup / trophy':p.kind==='medal'?'Medal':p.note||'Prize';
const PrizeList=({prizes}:{prizes:PPrize[]})=><ul className="pub-prizes">{prizes.map((p,i)=><li key={i}>{p.image&&<img src={p.image} alt={`${POSITION_NAMES[p.position]||p.position} ${p.kind}`}/>}<span><b>{POSITION_NAMES[p.position]||p.position}</b>{prizeText(p)}</span></li>)}</ul>;
const catMeta=(c:PCat)=>[c.event_type!=='singles'?c.event_type:null,c.gender,c.max_age!=null?`Under ${c.max_age+1}`:c.min_age!=null?`${c.min_age}+`:null,c.max_entries?plural(c.max_entries,'spot'):null].filter(Boolean).join(' · ');
const matchPrefix=(format:string,maxRound:number,m:PMatch)=>format==='single_elimination'?(m.round===maxRound?'F':m.round===maxRound-1?'SF':m.round===maxRound-2?'QF':`R${2**(maxRound-m.round+1)}`):'M';

function PubMatch({m,format,maxRound,onOpen}:{m:PMatch;format:string;maxRound:number;onOpen?:(m:PMatch)=>void}){
 const aWin=!!m.winner_name&&m.winner_name===m.player_a_name;
 const bWin=!!m.winner_name&&m.winner_name===m.player_b_name;
 const label=`${matchPrefix(format,maxRound,m)}${m.position}`;
 /* a bye is not a match: one line, no opponent slot, no score dashes, no chip */
 if(m.status==='bye')return <div className="draw-bye"><b>{m.player_a_name||m.player_b_name||'A player'}</b> had the bye <small>{label}</small></div>;
 return <article className="competition-match wttx-match" role={onOpen?'button':undefined} tabIndex={onOpen?0:undefined} onClick={onOpen?()=>onOpen(m):undefined} onKeyDown={onOpen?e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onOpen(m)}}:undefined}>
  <div className="wttx-meta"><span><b>{label}</b></span><span>{m.status==='bye'?'Automatic advance':''}</span></div>
  <div className="wttx-rows">
   <div className={`wttx-row has-ava${aWin?' win':''}`}><span className={`wttx-ava${m.player_a_name?'':' tbd'}`}>{m.player_a_name?wttInitials(m.player_a_name):'–'}</span><span className="p"><b>{m.player_a_name||'To be decided'}</b></span><span className="gw">{m.score_a??'—'}</span><GameScores sets={m.sets} side={0} win={aWin}/></div>
   <div className={`wttx-row has-ava${bWin?' win':''}`}><span className={`wttx-ava${m.player_b_name?'':' tbd'}`}>{m.player_b_name?wttInitials(m.player_b_name):'–'}</span><span className="p"><b>{m.player_b_name||(m.status==='bye'?'Bye':'To be decided')}</b></span><span className="gw">{m.score_b??'—'}</span><GameScores sets={m.sets} side={1} win={bWin}/></div>
  </div>
  {schedLine(m)&&<div className="wttx-meta"><span>{schedLine(m)}</span></div>}
  <div className="wttx-foot"><span className={`wttx-chip ${stateChip(m.status)}`}>{resultLabel(m)}</span><span>{format==='single_elimination'?advanceNote(m):''}</span></div>
 </article>;
}

/* Compact bracket card for the public draw: two dense rows with avatar
   slots, winner score in bold orange, status line under the card. */
function PubBracketCard({m,label}:{m:PMatch;label:string}){
 /* the bracket is a second renderer, so the bye rule has to live here too: a bye
    is one quiet line, not a card with an opponent called Bye and a score dash */
 if(m.status==='bye')return <div className="draw-bye"><b>{m.player_a_name||m.player_b_name||'A player'}</b> had the bye <small>{label}</small></div>;
 const aWin=!!m.winner_name&&m.winner_name===m.player_a_name;
 const bWin=!!m.winner_name&&m.winner_name===m.player_b_name;
 return <>
  <article className="competition-match wttx-match brk">
   <div className="wttx-rows">
    <div className={`wttx-row has-ava${aWin?' win':''}`}><span className={`wttx-ava${m.player_a_name?'':' tbd'}`}>{m.player_a_name?wttInitials(m.player_a_name):'–'}</span><span className="p"><b>{aWin&&<i className="pub-tick" aria-hidden="true"><KitIcon name="check"/></i>}{m.player_a_name||'To be decided'}</b></span><span className="gw">{m.score_a??'—'}</span><GameScores sets={m.sets} side={0} win={aWin}/></div>
    <div className={`wttx-row has-ava${bWin?' win':''}`}><span className={`wttx-ava${m.player_b_name?'':' tbd'}`}>{m.player_b_name?wttInitials(m.player_b_name):'–'}</span><span className="p"><b>{bWin&&<i className="pub-tick" aria-hidden="true"><KitIcon name="check"/></i>}{m.player_b_name||(m.status==='bye'?'Bye':'To be decided')}</b></span><span className="gw">{m.score_b??'—'}</span><GameScores sets={m.sets} side={1} win={bWin}/></div>
   </div>
  </article>
  <div className="wttx-sched"><span>{label} · {resultLabel(m)}{schedLine(m)?` · ${schedLine(m)}`:''}</span><span>{m.status==='bye'?'Automatic advance':''}</span></div>
 </>;
}

type PDrawData=Pick<PData,'format'|'matches'|'groups'|'standings'|'champion'|'drawn'> & {best_of?:number|null;event_type?:string};
type Tab=string;
type CatView={id:string;label:string;view:PDrawData};
const drawGeo=(data:PDrawData)=>{
 const rounds=[...new Set(data.matches.map(m=>m.round))].sort((a,b)=>a-b);
 const maxRound=rounds.length?rounds[rounds.length-1]:0;
 const kMatches=data.format==='groups_elimination'?data.matches.filter(m=>!m.group_label):data.matches;
 const kRounds=[...new Set(kMatches.map(m=>m.round))].sort((a,b)=>a-b);
 const kMax=kRounds.length?kRounds[kRounds.length-1]:0;
 const top=data.format==='groups_elimination'?kMax:maxRound;
 const roundName=(r:number)=>data.format!=='round_robin'?(r===top?'Final':r===top-1?'Semi-finals':r===top-2?'Quarter-finals':`Round of ${2**(maxRound-r+1)}`):`Round ${r}`;
 return {rounds,maxRound,kMatches,kRounds,kMax,roundName};
};
/* The tabs are the event's own categories, in the order the organizer published
   them: Details first, then one tab per category, named by the category. A
   category tab carries that category's whole competition: its league tables
   first, then the knockout those tables feed. */
const PubGroups=({view,onOpenMatch}:{view:PDrawData;onOpenMatch?:(m:PMatch)=>void})=>{
 const bestOf=view.best_of??null;
 const [mx,setMx]=useState<string|null>(null);
 const groups=view.groups||[];
 if(!groups.length)return null;
 const matches=view.matches||[];
 /* the head-to-head grid behind the Matrix button: one row and one column per
   player in the group, the set score in every cell, the self-play diagonal out */
 const matrixOf=(g:{group:string;rows:{name:string}[]},ties:PMatch[])=>{
  const names=(g.rows||[]).map(r=>r.name);
  const cell=(a:string,b:string)=>{
   if(a===b)return {txt:'–',cls:'is-self'};
   const m=ties.find(x=>(x.player_a_name===a&&x.player_b_name===b)||(x.player_a_name===b&&x.player_b_name===a));
   if(!m||m.status!=='completed')return {txt:'·',cls:'',match:null as PMatch|null};
   const mine=m.player_a_name===a?m.score_a:m.score_b, theirs=m.player_a_name===a?m.score_b:m.score_a;
   return {txt:`${mine}–${theirs}`,cls:(mine??0)>(theirs??0)?'is-win-score':'is-loss-score',match:m};
  };
  return {names,cell};
 };
 return <div className="td-groups">
  {groups.map(g=>{
   const rows=g.rows||[];
   const ties=matches.filter(m=>(m.group_label||'')===String(g.group));
   const done=ties.length>0&&ties.every(m=>m.status==='completed');
   const mxData=matrixOf(g,ties);
   return <section className="grp" key={g.group} aria-label={`Group ${g.group} league table`}>
    <header className="grp-head"><h3 className="grp-title">Group {g.group}</h3>
     <span className={`td-chip ${done?'td-chip--done':'td-chip--todo'}`}><i/>{done?'Done':'To play'}</span>
     <button className="grp-mxbtn" type="button" onClick={()=>setMx(String(g.group))} aria-haspopup="dialog">Matrix<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg></button></header>
    <div className="ds-gs-head"><span>{view.event_type==='doubles'?'Pair':'Player'}</span><span>W-L</span><span>Points</span></div>
    {rows.map((r,i)=>{
     /* both qualifiers carry the same lime row and the same Qualified chip, so the two
        rows read alike and say what they are */
     const qualified=i<2&&rows.length>1;
     return <div className={`ds-gs-row${qualified?' is-lead is-q':''}`} key={r.name}>
      <span className="ds-gs-name"><i className="ds-gs-rk">{i+1}</i><span className="ds-gs-nm">{view.event_type==='doubles'&&!r.name.includes(' / ')?`${r.name} / Partner TBC`:r.name}</span>{qualified?<span className="td-chip td-chip--todo td-chip--qual">Qualified</span>:null}</span>
      <span className="ds-gs-wl">{r.won}-{r.lost}</span>
      <span className="ds-gs-pts">{r.points}</span>
     </div>})}
   </section>})}
  {groups.filter(g=>String(g.group)===mx).map(g=>{
   const ties=matches.filter(m=>(m.group_label||'')===String(g.group));
   const {names,cell}=matrixOf(g,ties);
   return <dialog key={g.group} className="app-dialog grp-dlg" ref={el=>{if(el&&!el.open)el.showModal()}} onClose={()=>setMx(null)} aria-labelledby={`mx-${g.group}-t`}>
    <div className="grp-dlg-in">
     <div className="grp-dlg-top"><div><p className="grp-dlg-kicker">Group {g.group}</p><h3 className="grp-dlg-title" id={`mx-${g.group}-t`}>Head to <em>head</em></h3></div>
      <button className="grp-dlg-x" type="button" onClick={()=>setMx(null)} aria-label="Close the matrix">×</button></div>
     <p className="grp-dlg-meta">round robin · {names.length} {view.event_type==='doubles'?'pairs':'players'} · the set score in every cell</p>
     <div className="grp-dlg-scroll"><table className="ds-mx">
      <thead><tr><th scope="col" className="ds-mx-corner">{view.event_type==='doubles'?'pair':'player'}</th>{names.map((n,i)=><th key={n} scope="col" className="ds-mx-co" tabIndex={0} data-name={n} title={n} aria-label={`Column ${i+1}, ${n}`}>{i+1}</th>)}<th scope="col" className="ds-mx-sum">Wins</th><th scope="col" className="ds-mx-sum">Losses</th><th scope="col" className="ds-mx-sum">Match Points</th><th scope="col" className="ds-mx-sum">Rank</th></tr></thead>
      <tbody>{names.map((n,i)=>{const row=(g.rows||[])[i];return <tr key={n}>
       <th scope="row"><i className="ds-mx-n">{i+1}</i><span className="ds-mx-full">{n}</span><span className="ds-mx-short">{n.split(' ')[0]}</span></th>
       {names.map(b=>{const c=cell(n,b);return <td key={b} className={c.cls}>{c.match
         ?<button type="button" className={`ds-mx-cell${formatState(c.match as never,bestOf)==='live'?' is-live':''}`} onClick={()=>onOpenMatch?.(c.match!)} aria-label={`${n} against ${b}, ${c.txt.replace('–',' games to ')}${formatState(c.match as never,bestOf)==='live'?', live':''}. Open the match sheet`}>{c.txt}{formatState(c.match as never,bestOf)==='live'?<i className="ds-mx-live">Live</i>:null}</button>
         :c.txt}</td>})}
       <td className="ds-mx-sum">{row?.won??0}</td><td className="ds-mx-sum">{row?.lost??0}</td><td className="ds-mx-sum">{row?.points??0}</td><td className="ds-mx-sum ds-mx-rank">{i+1}</td>
      </tr>})}</tbody>
     </table></div>
    </div>
   </dialog>})}
 </div>;
};
const PubCategory=({view,tournament}:{view:PDrawData;tournament?:string|null})=>{
 const hasKnockout=view.format!=='round_robin'&&view.matches.some(m=>!m.group_label);
 /* the sheet opens over the draw, so the bracket stays behind it and closing
    returns to the round that was on screen */
 const [sheet,setSheet]=useState<PMatch|null>(null);
 const lastRound=view.matches.length?Math.max(...view.matches.map(m=>m.round)):0;
 return <div className="pub-cat-block td-panel">
  <PubGroups view={view} onOpenMatch={setSheet}/>
  {hasKnockout?<PubPanel data={view} tab="brackets" onOpenMatch={setSheet}/>:null}
  {sheet&&<AppDialog title={`${sheet.player_a_name||'To be decided'} vs ${sheet.player_b_name||(sheet.status==='bye'?'Bye':'To be decided')}`} heading={<MatchSheetHead bestOf={view.best_of} stageLabel={sheet.group_label?`Group ${sheet.group_label}`:(sheet.round===lastRound?'Final':sheet.round===lastRound-1?'Semi-final':sheet.round===lastRound-2?'Quarter-final':undefined)} match={sheet} lastRound={lastRound} sport="table_tennis" tournament={tournament}/>} onClose={()=>setSheet(null)}>
   <MatchSheet bestOf={view.best_of} stageLabel={sheet.group_label?`Group ${sheet.group_label}`:(sheet.round===lastRound?'Final':sheet.round===lastRound-1?'Semi-final':sheet.round===lastRound-2?'Quarter-final':undefined)} match={sheet} lastRound={lastRound} sport="table_tennis"/>
  </AppDialog>}
 </div>;
};
function PubPanel({data,tab,onOpenMatch}:{data:PDrawData;tab:Tab;onOpenMatch?:(m:PMatch)=>void}){
 /* the final column shows a champion only when the final satisfies the format */
 const finalRound=data.matches.length?Math.max(...data.matches.map(m=>m.round)):0;
 const theFinal=data.matches.find(m=>m.round===finalRound&&m.status==='completed');
 const needGames=data.best_of&&data.best_of>1?Math.ceil(data.best_of/2):0;
 const finalIncomplete=!!(needGames&&theFinal&&Math.max((theFinal.sets||[]).filter(s=>s.a>s.b).length,(theFinal.sets||[]).filter(s=>s.b>s.a).length)<needGames);
 const {rounds,maxRound,kMatches,kRounds,kMax,roundName}=drawGeo(data);
 if(!data.drawn)return <div className="live-empty"><span className="live-empty-icon"><KitIcon name="crown"/></span><h3>No draw published yet</h3><p>The organizer has published this tournament but has not generated the draw. Check back closer to the start date.</p></div>;
 if(tab==='brackets'){
  if(data.format==='round_robin')return <p className="pub-t-note">This category runs as a league, so it has no bracket.</p>;
  const cols=kRounds.map(r=>({name:roundName(r),cards:kMatches.filter(m=>m.round===r)}));
  return <div className="pub-draw-shell">
   <div className="pub-draw-head"><b>{FORMAT_NAMES[data.format]||fmt(data.format)} draw</b></div>
   <PublicDraw bestOf={data.best_of} rounds={cols} onOpenMatch={onOpenMatch?m=>{const hit=data.matches.find(x=>x.round===m.round&&x.position===m.position);if(hit)onOpenMatch(hit)}:undefined}/>
  </div>;
 }
 if(tab==='points'){
  if(!(data.standings||data.groups))return <p className="pub-t-note">This category runs as a knockout, so it has no points table.</p>;
  return <div className="pub-t-grid2">
  {data.groups&&data.groups.map(g=><article className="competition-group wttx-group pub-t-standings" key={g.group}><h4>Group {g.group}</h4><div className="wttx-table-scroll"><table><thead><tr><th>#</th><th>{data.event_type==='doubles'?'Pair':'Player'}</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>PD</th><th>Pts</th></tr></thead><tbody>{g.rows.map((r,i)=><tr key={r.name}><td>{i+1}</td><th>{data.event_type==='doubles'&&!r.name.includes(' / ')?`${r.name} / Partner TBC`:r.name}</th><td>{r.played}</td><td>{r.won}</td><td>{r.drawn}</td><td>{r.lost}</td><td>{r.score_for-r.score_against}</td><td>{r.points_for-r.points_against}</td><td className="pts">{r.points}</td></tr>)}</tbody></table></div><p>Win 2 pts, draw 1. Ties: game difference, then point difference. Top two advance.</p></article>)}
  {data.standings&&<article className="competition-group wttx-group pub-t-standings"><h4>Standings</h4><div className="wttx-table-scroll"><table><thead><tr><th>#</th><th>{data.event_type==='doubles'?'Pair':'Player'}</th><th>P</th><th>W</th><th>D</th><th>L</th><th>Pts</th></tr></thead><tbody>{data.standings.map((s,i)=><tr key={s.name}><td>{i+1}</td><th>{data.event_type==='doubles'&&!s.name.includes(' / ')?`${s.name} / Partner TBC`:s.name}</th><td>{s.played}</td><td>{s.won}</td><td>{s.drawn}</td><td>{s.lost}</td><td className="pts">{s.points}</td></tr>)}</tbody></table></div><p>Completed matches only. The organizer certifies final standings.</p></article>}
 </div>}
 if(tab==='league')return <div className="pub-t-matches">
  {data.groups&&data.groups.map(g=>[...new Set(data.matches.filter(m=>m.group_label===g.group).map(m=>m.round))].sort((a,b)=>a-b).map(r=><section className="pub-t-round" key={g.group+r}><h4 className="wttx-round">Group {g.group} · Round {r}</h4><div className="pub-t-grid2">{data.matches.filter(m=>m.group_label===g.group&&m.round===r).map((m,i)=><PubMatch key={`${m.round}-${m.position}`} m={{...m,position:i+1}} format={data.format} maxRound={kMax} onOpen={onOpenMatch}/>)}</div></section>))}
  {!data.groups&&rounds.map(r=><section className="pub-t-round" key={r}><h4 className="wttx-round">{roundName(r)}</h4><div className="pub-t-grid2">{data.matches.filter(m=>m.round===r).map(m=><PubMatch key={`${m.round}-${m.position}`} m={m} format={data.format} maxRound={maxRound} onOpen={onOpenMatch}/>)}</div></section>)}
 </div>;
 return null;
}

/* One running line under the title: what is done, what is on court now, and when
   the last round starts. It is built from the draw only, so it never claims more
   than the data says, and it says nothing at all when there is no draw yet. */
function summaryOf(data:PDrawData){
 if(!data.drawn)return 'The draw is not published yet.';
 const rounds=[...new Set(data.matches.map(m=>m.round))].sort((a,b)=>a-b);
 if(!rounds.length)return 'No matches in the draw yet.';
 const bestOf=data.best_of??null;
 const {roundName}=drawGeo(data);
 const label=(r:number)=>roundName(r).toLowerCase();
 const last=rounds[rounds.length-1];
 const done=rounds.filter(r=>data.matches.filter(m=>m.round===r).every(m=>formatState(m,bestOf)==='full-time'));
 const doneRound=done.length?done[done.length-1]:null;
 const liveRound=rounds.find(r=>data.matches.some(m=>m.status==='scheduled'))??null;
 const finalMatch=data.matches.filter(m=>m.round===last).find(m=>m.scheduled_at&&m.status!=='completed');
 const parts:string[]=[];
 /* what is done, then where play is now, then when the final starts - and never
    the same round named twice, which is what made it read as a stutter */
 if(doneRound!=null&&doneRound!==liveRound)parts.push(`${label(doneRound)} done`);
 if(liveRound!=null&&liveRound!==last){
  const m=data.matches.find(x=>x.round===liveRound&&x.status==='scheduled');
  parts.push(m?.court?`${label(liveRound)} on ${m.court.toLowerCase()}`:`${label(liveRound)} next`);
 }
 if(finalMatch?.scheduled_at){
  const time=new Date(finalMatch.scheduled_at).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'});
  parts.push(`${data.format==='round_robin'?'last round':'final'} at ${time}`);
 }else if(liveRound===last&&doneRound===last){
  parts.push('draw complete');
 }
 const line=parts.join(', ');
 return line?line.charAt(0).toUpperCase()+line.slice(1)+'.':'No matches played yet.';
}

/* The page opens on the event itself: what it is, how it runs, the categories it
   runs, the money and the trophies, and when it happens. A visitor reads this
   before any match, so it is the first tab and the one the page loads on. */
function PubDetails({data}:{data:PData}){
 const t=data.tournament;
 /* the match length is the category's, not the draw's: one event can run
    different lengths per category, so it is printed only when every category
    that states one states the same, and left out when none does */
 const lengths=[...new Set((data.categories||[]).map(c=>(c as {best_of?:number|null}).best_of).filter((n):n is number=>typeof n==='number'&&n>1))];
 const matchLength=lengths.length===1?lengths[0]:null;
 const dates=dateRangeLabel(t.starts_on,t.ends_on);
 return <div className="pub-t-info">
  <article className="pub-card"><h3>About the event</h3>
   <p className="pub-t-desc">{t.description||'No description added by the organizer.'}</p>
  </article>
  {/* Hero already states sport, format, dates, venue, organiser and the
      registration window; this card carries only what the hero does not. */}
  <article className="pub-card"><h3>Entry</h3>
   <ul className="pub-t-facts">
    <li><span>Entry fee</span><b>{t.entry_fee_paise>0?inr(t.entry_fee_paise):'Free'}</b></li>
    <li><span>Who can enter</span><b>{t.entry_scope==='club'?'This academy’s players':'Open to all players'}</b></li>
    {matchLength&&<li><span>Match length</span><b>Best of {matchLength}</b></li>}
    {!dates&&<li><span>Dates</span><b>Not scheduled yet</b></li>}
    {!regLine(t)&&<li><span>Entries</span><b>Entry dates not set</b></li>}
    {!t.venue&&!t.city&&<li><span>Venue</span><b>To be confirmed</b></li>}
   </ul>
  </article>
  <article className="pub-card"><h3>Categories</h3>
   {data.categories.length>0?<div className="pub-t-cats">{data.categories.map(c=><article key={c.id} className="pub-t-cat"><b>{c.label}</b><span>{catMeta(c)}</span><span>{c.fee_paise>0?inr(c.fee_paise):'Free entry'}</span>{c.format&&c.format!==t.format&&<span>Format: {FORMAT_NAMES[c.format]||c.format}</span>}{typeof c.best_of==='number'&&c.best_of>1&&c.best_of!==matchLength?<span>Match length: Best of {c.best_of}</span>:null}{c.prizes&&c.prizes.length>0&&<PrizeList prizes={c.prizes}/>}</article>)}</div>:<p className="pub-t-note">No categories published yet.</p>}
  </article>
  <article className="pub-card"><h3>Prizes and trophies</h3>
   {data.tournament_prizes&&data.tournament_prizes.length>0?<PrizeList prizes={data.tournament_prizes}/>:<p className="pub-t-note pub-prize-empty">No prize list published yet.</p>}
  </article>
 </div>;
}

/* demoData renders the page from a fixture instead of the API, so the same
   component can be published as a static page that behaves exactly like the app.
   Nothing else changes: same markup, same draw, same tabs. */
export function PublicTournament({id,demoData}:{id:string;demoData?:PData}){
 const [data,setData]=useState<PData|null>(demoData??null);
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(!demoData);
 const [cats,setCats]=useState<string[]|null>(null);
 const [tabSel,setTabSel]=useState<Tab|''>('');
 const [copied,setCopied]=useState(false);const [updatedAt,setUpdatedAt]=useState<Date|null>(null);
 useEffect(()=>{setPublicPage(true);return()=>setPublicPage(false)},[]);
 useEffect(()=>{if(demoData)return;let off=false;const load=async(first:boolean)=>{try{
  const r=await fetch(`${import.meta.env.BASE_URL}api/live/public/tournaments/${id}`);
  if(!r.ok)throw new Error(r.status===404?'not-found':'load-failed');
  const d=await r.json();if(!off){setData(d);setUpdatedAt(new Date())}
 }catch(e){if(!off&&first)setError((e as Error).message)}finally{if(!off&&first)setLoading(false)}};
 void load(true);const timer=setInterval(()=>{if(!document.hidden)void load(false)},30000);
 return()=>{off=true;clearInterval(timer)}},[id]);
 if(loading)return <main className="simple-page pub-t"><p role="status">Loading tournament…</p></main>;
 if(error||!data)return <main className="simple-page pub-t"><div className="eyebrow">TOURNAMENT</div><h1>This tournament page<br/><em>is not available.</em></h1><p>The event may be unpublished, cancelled, or the link may be wrong. Public pages appear once the organizer publishes the tournament.</p><a className="button primary" href={import.meta.env.BASE_URL}>Explore Accadon</a></main>;
 const t=data.tournament;
 const cds=data.category_draws||[];
 /* Categories are a multi-select: every picked category gets its own block, one
    table per category stacked, each headed by the category it belongs to. That
    is the honest way to keep several categories readable; merging them would
    put two different competitions in one table. */
 const catLabelOf=(cid:string)=>data.categories.find(c=>c.id===cid)?.label||'Category';
 const drawnViews:CatView[]=cds.map(c=>({id:c.category_id,label:catLabelOf(c.category_id),view:{...c,drawn:true} as PDrawData}));
 const views:CatView[]=drawnViews.length?drawnViews:[{id:'',label:'',view:data as PDrawData}];
 const tabs:Tab[]=drawnViews.length?['details',...drawnViews.map(v=>v.id)]:(data.drawn?['details','competition']:['details']);
 const tab:Tab=tabSel&&tabs.includes(tabSel)?tabSel:(drawnViews.length?drawnViews[0].id:data.drawn?'competition':'details');
 /* an event with no categories still needs one tab for its competition, named
   by its format rather than by a word like Bracket */
 const tabLabel=(x:Tab)=>x==='details'?'Details':(drawnViews.find(v=>v.id===x)?.label||FORMAT_NAMES[data.format]||fmt(data.format));
 const share=async()=>{const url=location.href;try{if(navigator.share){await navigator.share({title:t.name,url});return}await navigator.clipboard.writeText(url);setCopied(true);setTimeout(()=>setCopied(false),2000)}catch{/* user cancelled */}};

 const phase=phaseOf(t,data.drawn,finalStateOf((data.category_draws&&data.category_draws.length?data.category_draws[0]:data) as never));
 const chipCls=phase==='completed'?'g':phase==='running'?'live':'a';
 const chipText=phase==='completed'?'Completed'
  :phase==='running'?'In progress'
  :phase==='open'?'Open for entries'
  :phase==='upcoming'?`Entries open ${dLabel(t.registration_opens||'')}`
  :'Entries closed';
 const canEnter=t.status==='published'&&phase==='open';
 const dateText=dateRangeLabel(t.starts_on,t.ends_on);
 const words=t.name.trim().split(/\s+/);
 const titleLast=words.length>1?words[words.length-1]:'';
 const titleLead=titleLast?words.slice(0,-1).join(' '):t.name;
 const summary=summaryOf(views[0]?.view||(data as PDrawData));
 const brand=t.brand_primary||undefined, accent=t.brand_accent||undefined;
 return <main className="simple-page pub-t pub-t2" style={{['--pub-brand' as string]:brand,['--pub-accent' as string]:accent} as React.CSSProperties}>
  <nav className="pub-crumb" aria-label="Breadcrumb">
   <a className="pub-back" href={import.meta.env.BASE_URL} aria-label="Back to tournaments"><KitIcon name="left"/></a>
   <span><a href={import.meta.env.BASE_URL}>Tournaments</a><i>/</i><b>{t.name}</b></span>
  </nav>
  <header className="pub-hero">
   <div className="pub-hero-main">
    {t.brand_logo?<img className="pub-brand-logo" src={t.brand_logo} alt=""/>:null}
    <h1>{titleLead}{titleLast?<> <em>{titleLast}</em></>:null}</h1>
    <div className="pub-hero-summary">
     <p>{summary}</p>
     <span className="pub-sum-chips"><span className={`pub-status ${chipCls}`}>{(phase==='running')&&<i className="pub-dot" aria-hidden="true"/>}{chipText}</span>{t.entry_scope==='club'&&<span className="pub-status s">In-club event</span>}</span>
    </div>
    <ul className="pub-facts">
     <li><KitIcon name="target"/>{sportName(t.sport)}</li>
     <li>{FORMAT_NAMES[t.format]||fmt(t.format)}</li>
     {dateText&&<li><KitIcon name="calendar"/>{dateText}</li>}
     {t.venue&&<li><KitIcon name="pin"/>{t.venue}</li>}
     {t.city&&!t.venue&&<li><KitIcon name="pin"/>{t.city}</li>}
     <li>By {t.organizer_name}</li>
    </ul>
    {regLine(t)&&<p className="pub-hero-reg">{regLine(t)}</p>}{updatedAt&&<p className="pub-updated" role="status">Results update automatically · Updated {updatedAt.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}</p>}
   </div>
   <div className={`pub-hero-cta${canEnter?'':' is-closed'}`}>
    {canEnter&&<a className="button primary" href={`${import.meta.env.BASE_URL}#/app?register=${t.id}`}>Register now <KitIcon name="arrow"/></a>}
    <button type="button" className="button pub-share" onClick={share}>{copied?'Link copied':'Share'}</button>
   </div>
  </header>
  {(data.streams||[]).some(x=>x.state==='live')?<div className="pub-live" role="status">
   <span className="pub-live-dot" aria-hidden="true"/>Live now
   {(data.streams||[]).filter(x=>x.state==='live').map(x=><a key={x.id} className="button primary" href={x.url} target="_blank" rel="noreferrer noopener">Watch {x.label||'the stream'}</a>)}
  </div>:null}
  <SponsorStrip sponsors={data.sponsors||[]} where="header"/>
  <div className="pub-bar">
   <div className="tour-detail-tabs pub-t-tabs" role="tablist" aria-label="Tournament views">{tabs.map(x=><button key={x} role="tab" aria-selected={tab===x} onClick={()=>setTabSel(x)}>{tabLabel(x)}</button>)}</div>
  </div>
  <section className="pub-panel route-in" key={tab} aria-live="polite">
   {tab==='details'?<PubDetails data={data}/>:<>
    {(()=>{const v=views.find(x=>x.id===tab)||views[0];return v?<>
     {v.view.champion&&<p className="live-success pub-champion" role="status">{v.label?`${v.label} champion`:'Champion'}: <b>{v.view.champion}</b></p>}
     <PubCategory view={v.view} tournament={data.tournament.name}/>
    </>:null})()}
   </>}
  </section>
  {(data.media||[]).length?<section className="pub-gallery" aria-label="Photos">
   <h3>Photos</h3>
   <ul>{(data.media||[]).map(m=><li key={m.id}>{m.image?<img src={m.image} alt={m.caption||'Tournament photo'}/>:<a href={m.url} target="_blank" rel="noreferrer noopener">{m.caption||m.url}</a>}{m.caption&&m.image?<span>{m.caption}</span>:null}</li>)}</ul>
  </section>:null}
  <SponsorStrip sponsors={data.sponsors||[]} where="court"/>
  <SponsorStrip sponsors={data.sponsors||[]} where="footer"/>
  <p className="pub-t-foot">Public tournament page by Accadon. Entries and scoring are managed by the organizer; contact the academy for corrections.</p>
  <a className="button primary" href={import.meta.env.BASE_URL}>Run your own tournament <KitIcon name="arrow"/></a>
 </main>;
}
