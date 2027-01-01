import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';
import {KitSelect} from './KitPickers';
import {KitIcon} from './KitIcon';
import {WttBracket,wttInitials} from './components/WttBracket';
import {AppDialog} from './AppDialog';
import {MatchSheet,MatchSheetHead} from './MatchSheet';
type GameSet={a:number;b:number};
type Match={id:string;round:number;position:number;player_a:string|null;player_b:string|null;player_a_name:string|null;player_b_name:string|null;winner_name:string|null;score_a:number|null;score_b:number|null;sets:GameSet[]|null;result_type:string;status:string;scheduled_at:string|null;court:string;group_label?:string|null};
type Draw={id:string;format:string;status:string;created_at:string};
type Entry={id:string;category_id?:string|null;tournament_id:string;player_id:string;status:string;seed:number|null;participant_name:string;player_name:string};
type StandingRow={player_id:string;name:string;played:number;won:number;drawn:number;lost:number;points:number;score_for:number;score_against:number;points_for:number;points_against:number};
type Results={format:string;complete:boolean;champion?:string|null;groups?:{group:string;rows:StandingRow[]}[]|null;standings?:{player_id:string;name:string;played:number;won:number;drawn:number;lost:number;points:number;score_for:number;score_against:number}[];rounds?:{round:number;matches:{position:number;player_a_name:string|null;player_b_name:string|null;score_a:number|null;score_b:number|null;sets:GameSet[]|null;result_type:string;status:string;winner_name:string|null}[]}[]};
const fmt=(f:string)=>f.replaceAll('_',' ');
const schedChip=(m:Match)=>m.status==='bye'?'Bye':null;
const resultChip=(m:Match)=>m.status!=='completed'?null:m.result_type==='walkover'?`Walkover · ${m.winner_name} advances`:m.result_type==='retired'?`Retired · ${m.winner_name} advances`:`Completed${m.winner_name?` · ${m.winner_name}`:''}`;
function SetLine({sets}:{sets:GameSet[]|null}){if(!sets||!sets.length)return null;return <div className="draw-sets">{sets.map((g,i)=><span key={i}>{g.a}–{g.b}</span>)}</div>}
const fmtWhen=(iso:string)=>new Date(iso).toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
const scheduleLine=(m:Match)=>{if(!m.scheduled_at&&!m.court)return'';return [m.scheduled_at?fmtWhen(m.scheduled_at):'',m.court||''].filter(Boolean).join(' · ')};
const toLocalInput=(iso:string)=>{const d=new Date(iso);const p=(n:number)=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`};
/* Fixture entry: when and where the match is played. Both players are notified. */
function ScheduleEditor({m,busy,run}:{m:Match;busy:boolean;run:(fn:()=>Promise<unknown>,ok:string)=>void}){
 const [at,setAt]=useState(m.scheduled_at?toLocalInput(m.scheduled_at):'');
 const [court,setCourt]=useState(m.court||'');
 const save=()=>run(()=>api(`/matches/${m.id}/schedule`,'PATCH',{scheduled_at:at?new Date(at).toISOString():null,court}),'Fixture saved. Players are notified.');
 return <div className="draw-score"><div className="draw-score-row"><input type="datetime-local" aria-label="Match time" value={at} onChange={e=>setAt(e.target.value)}/><input type="text" maxLength={60} placeholder="Court / table" aria-label="Court or table" value={court} onChange={e=>setCourt(e.target.value)}/></div><div><button className="live-secondary" disabled={busy} onClick={save}>{busy?'Saving…':'Save fixture'}</button></div></div>;
}
/* Result entry: total score, game by game, walkover or retired. The server
   validates again; this form only shapes the payload honestly. */
function ScoreEditor({m,busy,run}:{m:Match;busy:boolean;run:(fn:()=>Promise<unknown>,ok:string)=>void}){
 const [mode,setMode]=useState('total');
 const [a,setA]=useState(''),[b,setB]=useState('');
 const [games,setGames]=useState<{a:string;b:string}[]>([{a:'',b:''}]);
 const [winner,setWinner]=useState<'a'|'b'>('a');
 const nameA=m.player_a_name||'Player A',nameB=m.player_b_name||'Player B';
 const setGame=(i:number,side:'a'|'b',v:string)=>setGames(g=>g.map((x,xi)=>xi===i?{...x,[side]:v}:x));
 const parsedGames=games.filter(g=>g.a!==''&&g.b!=='').map(g=>({a:Number(g.a),b:Number(g.b)}));
 const save=()=>{
  if(mode==='total'){if(a===''||b==='')return;run(()=>api(`/matches/${m.id}/score`,'POST',{score_a:Number(a),score_b:Number(b)}),'Result saved.');return}
  if(mode==='games'){if(!parsedGames.length)return;run(()=>api(`/matches/${m.id}/score`,'POST',{sets:parsedGames}),'Result saved.');return}
  if(mode==='walkover'){run(()=>api(`/matches/${m.id}/score`,'POST',{result_type:'walkover',winner_side:winner}),'Walkover recorded.');return}
  run(()=>api(`/matches/${m.id}/score`,'POST',{result_type:'retired',winner_side:winner,...(parsedGames.length?{sets:parsedGames}:{})}),'Retirement recorded.')};
 return <div className="draw-score">
  <KitSelect label="Result type" value={mode} options={[{value:'total',label:'Played - total score'},{value:'games',label:'Played - game by game'},{value:'walkover',label:'Walkover'},{value:'retired',label:'Retired'}]} onChange={setMode}/>
  {mode==='total'&&<div className="draw-score-row"><input type="number" min={0} max={999} aria-label={`Score ${nameA}`} value={a} onChange={e=>setA(e.target.value)}/><span>-</span><input type="number" min={0} max={999} aria-label={`Score ${nameB}`} value={b} onChange={e=>setB(e.target.value)}/></div>}
  {(mode==='games'||mode==='retired')&&<div className="draw-score-games">{games.map((g,i)=><div className="draw-score-row" key={i}><small>G{i+1}</small><input type="number" min={0} max={99} aria-label={`Game ${i+1} ${nameA}`} value={g.a} onChange={e=>setGame(i,'a',e.target.value)}/><span>-</span><input type="number" min={0} max={99} aria-label={`Game ${i+1} ${nameB}`} value={g.b} onChange={e=>setGame(i,'b',e.target.value)}/></div>)}<button type="button" className="live-secondary" onClick={()=>setGames(g=>[...g,{a:'',b:''}])}>+ Add game</button>{mode==='retired'&&<small className="live-muted">Games already finished when the player retired. Optional.</small>}</div>}
  {(mode==='walkover'||mode==='retired')&&<KitSelect label={mode==='walkover'?'Walkover won by':'Goes through'} value={winner} options={[{value:'a',label:nameA},{value:'b',label:nameB}]} onChange={v=>setWinner(v as 'a'|'b')}/>}
  <div><button className="live-secondary" disabled={busy} onClick={save}>{busy?'Saving…':'Save result'}</button></div>
 </div>;
}
/* Bracket tree card for the console: same look as the public bracket, plus
   Result / Fixture actions for managers on scheduled matches. */
function AdminBracketCard({m,label,canManage,dock,setDock}:{m:Match;label:string;canManage:boolean;dock:{id:string;mode:'result'|'fixture'}|null;setDock:(d:{id:string;mode:'result'|'fixture'}|null)=>void}){
 /* a bye is not a match: no opponent, no result, no fixture to set. One quiet line. */
 if(m.status==='bye')return <div className="draw-bye"><b>{m.player_a_name||m.player_b_name||'A player'}</b> had the bye <small>{label}</small></div>;
 const aWin=!!m.winner_name&&m.winner_name===m.player_a_name;
 const bWin=!!m.winner_name&&m.winner_name===m.player_b_name;
 const status=m.status==='bye'?'Bye':m.status==='completed'?(m.result_type==='walkover'?'Walkover':m.result_type==='retired'?'Retired':'Completed'):'Scheduled';
 return <>
  <article className="competition-match wttx-match brk">
   <div className="wttx-rows">
    <div className={`wttx-row has-ava${aWin?' win':''}`}><span className={`wttx-ava${m.player_a_name?'':' tbd'}`}>{m.player_a_name?wttInitials(m.player_a_name):'–'}</span><span className="p"><b>{m.player_a_name||'To be decided'}</b></span>{m.status==='completed'?<span className="gw">{m.score_a??''}</span>:<span className="wttx-state">{status}</span>}<AdminGames sets={m.sets} side={0}/></div>
    <div className={`wttx-row has-ava${bWin?' win':''}`}><span className={`wttx-ava${m.player_b_name?'':' tbd'}`}>{m.player_b_name?wttInitials(m.player_b_name):'–'}</span><span className="p"><b>{m.player_b_name||(m.status==='bye'?'Bye':'To be decided')}</b></span>{m.status==='completed'?<span className="gw">{m.score_b??''}</span>:null}<AdminGames sets={m.sets} side={1}/></div>
   </div>
   {canManage&&m.status==='scheduled'&&<div className="draw-match-actions">{m.player_a&&m.player_b&&<button type="button" className="live-secondary" onClick={()=>setDock(dock&&dock.id===m.id&&dock.mode==='result'?null:{id:m.id,mode:'result'})}>Result ↗</button>}<button type="button" className="live-secondary" onClick={()=>setDock(dock&&dock.id===m.id&&dock.mode==='fixture'?null:{id:m.id,mode:'fixture'})}>Fixture ↗</button></div>}
   <div className="wttx-sched"><span>{label}{scheduleLine(m)?` · ${scheduleLine(m)}`:''}</span><span>{m.status==='bye'?'Automatic advance':''}</span></div>
  </article>
 </>;
}
function AdminGames({sets,side}:{sets:GameSet[]|null;side:0|1}){if(!sets||!sets.length)return null;return <span className="gs">{sets.map((g,i)=><b key={i} className={(side===0?g.a:g.b)>(side===0?g.b:g.a)?'gwin':undefined}>{side===0?g.a:g.b}</b>)}</span>}
/* League table for one group: W2/D1/L0, ties broken by game then point difference. */
function GroupTable({rows}:{rows:StandingRow[]}){
 return <div className="draw-standings"><table><thead><tr><th>#</th><th>Player</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>PD</th><th>Pts</th></tr></thead><tbody>{rows.map((r,i)=><tr key={r.player_id}><td>{i+1}</td><td>{r.name}</td><td>{r.played}</td><td>{r.won}</td><td>{r.drawn}</td><td>{r.lost}</td><td>{r.score_for-r.score_against}</td><td>{r.points_for-r.points_against}</td><td><b>{r.points}</b></td></tr>)}</tbody></table></div>;
}
export function DrawPanel({tournamentId,tournamentName,format,canManage,onChanged,bare,sport=''}:{tournamentId:string;tournamentName:string;format:string;canManage:boolean;onChanged?:()=>void;bare?:boolean;sport?:string}){
 const [draw,setDraw]=useState<Draw|null>(null),[matches,setMatches]=useState<Match[]>([]),[results,setResults]=useState<Results|null>(null);
 const [entries,setEntries]=useState<Entry[]>([]);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true);
 const [seeds,setSeeds]=useState<Record<string,string>>({});
 const [cats,setCats]=useState<{id:string;label:string;format:string|null;best_of?:number|null}[]>([]);const [cat,setCat]=useState('');const [catsReady,setCatsReady]=useState(false);
 const catQ=cat?`?category_id=${cat}`:'';const catBody=cat?{category_id:cat}:{};
 const [swapX,setSwapX]=useState(''),[swapY,setSwapY]=useState('');
 const [dock,setDock]=useState<{id:string;mode:'result'|'fixture'}|null>(null);const [sheet,setSheet]=useState<string|null>(null);
 const [view,setView]=useState<'bracket'|'list'>('bracket');
 const load=async()=>{setLoading(true);setError('');try{
  const d=await api(`/tournaments/${tournamentId}/draw${catQ}`);setDraw(d.draw);setMatches(d.matches);
  setResults(await api(`/tournaments/${tournamentId}/results${catQ}`));
 }catch(e){const m=(e as Error).message;if(m.includes('No draw')){setDraw(null);setMatches([]);setResults(null)}else setError(m)}
  try{const en=await api('/entries');setEntries((en.entries as Entry[]).filter(x=>x.tournament_id===tournamentId&&x.status==='accepted'&&(!cat||x.category_id===cat)))}catch{setEntries([])}
  finally{setLoading(false)}};
 useEffect(()=>{let live=true;setCatsReady(false);setCat('');(async()=>{try{const c=await api(`/tournaments/${tournamentId}/categories`);const list=(c.categories??c) as {id:string;label:string;format:string|null;best_of?:number|null}[];if(!live)return;setCats(list);if(list.some(x=>x.format))setCat(list[0].id)}catch{if(live)setCats([])}if(live)setCatsReady(true)})();return()=>{live=false}},[tournamentId]);
 useEffect(()=>{if(catsReady)void load()},[tournamentId,cat,catsReady]);
 useEffect(()=>{const s:Record<string,string>={};for(const e of entries)if(e.seed!=null)s[e.id]=String(e.seed);setSeeds(s)},[entries]);
 const run=async(fn:()=>Promise<unknown>,ok:string)=>{setBusy(true);setError('');setNotice('');try{await fn();await load();setNotice(ok);onChanged?.();return true}catch(e){setError((e as Error).message);return false}finally{setBusy(false)}};
 const saveSeed=(e:Entry)=>{const v=seeds[e.id]??'';void run(()=>api(`/entries/${e.id}`,'PATCH',{seed:v===''?null:Number(v)}),'Seed saved. It applies the next time the draw is generated.')};
 if(loading)return <p role="status">Loading draw…</p>;
 const rounds=[...new Set(matches.map(m=>m.round))].sort((a,b)=>a-b);
 const firstRound=matches.filter(m=>m.round===1&&m.status==='scheduled'&&m.player_a&&m.player_b);
 const swapPlayers:[string,string][]=firstRound.flatMap(m=>[[m.player_a!,m.player_a_name!],[m.player_b!,m.player_b_name!]] as [string,string][]);
 const locked=matches.some(m=>m.status==='completed');
 return <section className="draw-panel">{!bare&&<div className="live-list-heading"><h2>Draw &amp; scoring · {tournamentName}</h2><span className="ui-chip amber">{fmt(draw?.format||cats.find(c=>c.id===cat)?.format||format)}</span></div>}
 {cats.some(c=>c.format)&&<div className="draw-cat-switch"><KitSelect label="Category" value={cat} options={cats.map(c=>({value:c.id,label:c.label}))} onChange={v=>{setDock(null);setCat(v)}}/></div>}
 {error&&<div className="live-error" role="alert">{error}</div>}{notice&&<div className="live-success" role="status">{notice}</div>}
 {canManage&&entries.length>0&&<div className="draw-seeds"><h3>Seeds</h3><p className="live-muted">Seed 1 meets the last seed in round one. Unseeded players fill the remaining slots in entry order. Seeds apply the next time the draw is generated.</p><div className="draw-seed-rows">{entries.map((e,i)=><div className="draw-seed-row" key={e.id}><span><b>Seed {i+1}</b> {e.participant_name||e.player_name}</span><input type="number" min={1} max={10000} aria-label={`Seed for ${e.participant_name||e.player_name}`} placeholder="–" value={seeds[e.id]??''} onChange={ev=>setSeeds(p=>({...p,[e.id]:ev.target.value}))}/><button className="live-secondary" disabled={busy||(seeds[e.id]??'')===(e.seed!=null?String(e.seed):'')} onClick={()=>saveSeed(e)}>Save</button></div>)}</div></div>}
 {!draw?<div className="live-empty"><span className="live-empty-icon"><KitIcon name="crown"/></span><h3>No draw yet</h3><p>{canManage?(format==='groups_elimination'?'Generate the draw once at least 4 entries are accepted: groups + elimination needs two groups of two.':'Generate the draw once at least 2 entries are accepted. Round robin and single elimination brackets are built from the accepted entries.'):'The organizer has not generated the draw yet.'}</p>{canManage&&<button className="button primary" disabled={busy} onClick={()=>void run(()=>api(`/tournaments/${tournamentId}/draw`,'POST',catBody),'Draw generated.')}>{busy?'Working…':'Generate draw ↗'}</button>}</div>:<>
 {canManage&&<div className="live-record-actions"><button className="live-secondary" disabled={busy} onClick={()=>{if(window.confirm('Regenerate the draw from the current accepted entries? The existing draw and its scores are archived.'))void run(()=>api(`/tournaments/${tournamentId}/draw`,'POST',catBody),'Draw regenerated. The previous draw is archived.')}}>Regenerate from accepted entries</button></div>}
 {canManage&&(draw?.format||format)==='single_elimination'&&swapPlayers.length>=2&&!locked&&<div className="draw-swap"><h3>Swap first-round slots</h3><p className="live-muted">Available until the first result is recorded. Players holding a bye cannot be swapped in this stage.</p><div className="draw-swap-row"><KitSelect label="Player 1" value={swapX} options={[{value:'',label:'Choose player'},...swapPlayers.map(([id,n])=>({value:id,label:n}))]} onChange={setSwapX}/><KitSelect label="Player 2" value={swapY} options={[{value:'',label:'Choose player'},...swapPlayers.map(([id,n])=>({value:id,label:n}))]} onChange={setSwapY}/><button className="live-secondary" disabled={busy||!swapX||!swapY||swapX===swapY} onClick={()=>void run(()=>api(`/tournaments/${tournamentId}/draw/swap`,'POST',{player_x:swapX,player_y:swapY,...catBody}),'Slots swapped.')}>Swap</button></div></div>}
 {draw.format==='single_elimination'&&<div className="draw-view-toggle" role="tablist"><button role="tab" aria-selected={view==='bracket'} className="live-secondary" onClick={()=>setView('bracket')}>Bracket</button><button role="tab" aria-selected={view==='list'} className="live-secondary" onClick={()=>setView('list')}>List</button></div>}
 {draw.format==='groups_elimination'?<>
  {(results?.groups??[]).map(g=><div className="draw-round" key={g.group}><h3>Group {g.group}</h3><GroupTable rows={g.rows}/><div className="draw-matches">{matches.filter(m=>m.group_label===g.group).sort((a,b)=>a.round-b.round||a.position-b.position).map(m=><article className={'draw-match'+(m.status==='completed'?' done':'')} key={m.id} onClick={e=>{if((e.target as HTMLElement).closest('button'))return;setSheet(m.id)}}>
   <div className="draw-match-rows"><div className={m.winner_name&&m.winner_name===m.player_a_name?'winner':''}><span>{m.player_a_name||'To be decided'}</span><b>{m.score_a??''}</b></div><div className={m.winner_name&&m.winner_name===m.player_b_name?'winner':''}><span>{m.player_b_name||(m.status==='bye'?'Bye':'To be decided')}</span><b>{m.score_b??''}</b></div></div>
   <SetLine sets={m.sets}/>
   {canManage&&m.status==='scheduled'&&<div className="draw-match-actions">{m.player_a&&m.player_b&&<button type="button" className="live-secondary" onClick={()=>setDock(dock&&dock.id===m.id&&dock.mode==='result'?null:{id:m.id,mode:'result'})}>Result ↗</button>}<button type="button" className="live-secondary" onClick={()=>setDock(dock&&dock.id===m.id&&dock.mode==='fixture'?null:{id:m.id,mode:'fixture'})}>Fixture ↗</button></div>}
   <div className="draw-match-foot">{m.status==='bye'?<small className="draw-chip">Bye</small>:resultChip(m)?<small className="draw-chip">{resultChip(m)}</small>:scheduleLine(m)?<small className="draw-chip">{scheduleLine(m)}</small>:<small className="draw-chip">Scheduled</small>}</div>
  </article>)}</div></div>)}
  {rounds.filter(r=>matches.some(m=>m.round===r&&!m.group_label)).length>0&&<div className="draw-round"><h3>Knockout</h3><div className="draw-matches">{matches.filter(m=>!m.group_label).sort((a,b)=>a.round-b.round||a.position-b.position).map(m=><article className={'draw-match'+(m.status==='completed'?' done':'')} key={m.id} onClick={e=>{if((e.target as HTMLElement).closest('button'))return;setSheet(m.id)}}>
   <div className="draw-match-rows"><div className={m.winner_name&&m.winner_name===m.player_a_name?'winner':''}><span>{m.player_a_name||'To be decided'}</span><b>{m.score_a??''}</b></div><div className={m.winner_name&&m.winner_name===m.player_b_name?'winner':''}><span>{m.player_b_name||'To be decided'}</span><b>{m.score_b??''}</b></div></div>
   <SetLine sets={m.sets}/>
   {canManage&&m.status==='scheduled'&&<div className="draw-match-actions">{m.player_a&&m.player_b&&<button type="button" className="live-secondary" onClick={()=>setDock(dock&&dock.id===m.id&&dock.mode==='result'?null:{id:m.id,mode:'result'})}>Result ↗</button>}<button type="button" className="live-secondary" onClick={()=>setDock(dock&&dock.id===m.id&&dock.mode==='fixture'?null:{id:m.id,mode:'fixture'})}>Fixture ↗</button></div>}
   <div className="draw-match-foot">{resultChip(m)?<small className="draw-chip">{resultChip(m)}</small>:scheduleLine(m)?<small className="draw-chip">{scheduleLine(m)}</small>:<small className="draw-chip">Scheduled</small>}</div>
  </article>)}</div></div>}
 </>:draw.format==='single_elimination'&&view==='bracket'?<WttBracket rounds={rounds.map(r=>({name:r===Math.max(...rounds)?'Final':r===Math.max(...rounds)-1?'Semi-finals':r===Math.max(...rounds)-2?'Quarter-finals':`Round ${r}`,cards:matches.filter(m=>m.round===r).map(m=>({key:`${m.round}-${m.position}`,hot:!!m.winner_name,node:<AdminBracketCard m={m} label={`${r===Math.max(...rounds)?'F':r===Math.max(...rounds)-1?'SF':r===Math.max(...rounds)-2?'QF':'R'}${m.position}`} canManage={canManage} dock={dock} setDock={setDock}/>}))}))}/>:<>
 {rounds.map(r=><div className="draw-round" key={r}><h3>{draw.format==='single_elimination'?(r===Math.max(...rounds)?'Final':r===Math.max(...rounds)-1?'Semifinals':`Round ${r}`):`Round ${r}`}</h3><div className="draw-matches">{matches.filter(m=>m.round===r).map(m=><article className={'draw-match'+(m.status==='completed'?' done':'')} key={m.id} onClick={e=>{if((e.target as HTMLElement).closest('button'))return;setSheet(m.id)}}>
  <div className="draw-match-rows"><div className={m.winner_name&&m.winner_name===m.player_a_name?'winner':''}><span>{m.player_a_name||'To be decided'}</span><b>{m.score_a??''}</b></div><div className={m.winner_name&&m.winner_name===m.player_b_name?'winner':''}><span>{m.player_b_name||(m.status==='bye'?'Bye':'To be decided')}</span><b>{m.score_b??''}</b></div></div>
  <SetLine sets={m.sets}/>
  {canManage&&m.status==='scheduled'&&<div className="draw-match-actions">{m.player_a&&m.player_b&&<button type="button" className="live-secondary" onClick={()=>setDock(dock&&dock.id===m.id&&dock.mode==='result'?null:{id:m.id,mode:'result'})}>Result ↗</button>}<button type="button" className="live-secondary" onClick={()=>setDock(dock&&dock.id===m.id&&dock.mode==='fixture'?null:{id:m.id,mode:'fixture'})}>Fixture ↗</button></div>}
  <div className="draw-match-foot">{m.status==='bye'?<small className="draw-chip">Bye</small>:resultChip(m)?<small className="draw-chip">{resultChip(m)}</small>:scheduleLine(m)?<small className="draw-chip">{scheduleLine(m)}</small>:<small className="draw-chip">Scheduled</small>}</div>
 </article>)}</div>
 </div>)}</>}
 {sheet&&(()=>{const m=matches.find(x=>x.id===sheet);if(!m)return null;const lastRound=matches.length?Math.max(...matches.map(x=>x.round)):0;
  return <AppDialog title={`${m.player_a_name||'To be decided'} vs ${m.player_b_name||(m.status==='bye'?'Bye':'To be decided')}`} heading={<MatchSheetHead bestOf={cats.find(c=>c.id===cat)?.best_of??null} match={m} lastRound={lastRound} sport={sport} tournament={tournamentName}/>} onClose={()=>setSheet(null)}>
   <MatchSheet bestOf={cats.find(c=>c.id===cat)?.best_of??null} match={m} lastRound={lastRound} sport={sport} tournament={tournamentName} actions={canManage&&m.status==='scheduled'?<>
    {m.player_a&&m.player_b&&<button type="button" className="button primary" onClick={()=>{setSheet(null);setDock({id:m.id,mode:'result'})}}>Record result</button>}
    <button type="button" className="live-secondary" onClick={()=>{setSheet(null);setDock({id:m.id,mode:'fixture'})}}>Set time and court</button>
   </>:undefined}/>
  </AppDialog>})()}
 {dock&&(()=>{const m=matches.find(x=>x.id===dock.id);if(!m)return null;return <AppDialog title={`${m.player_a_name||'To be decided'} vs ${m.player_b_name||(m.status==='bye'?'Bye':'To be decided')}`} onClose={()=>setDock(null)}><p className="live-muted">{dock.mode==='result'?'Record the result. Both players are notified.':'Set the time and place. Both players are notified.'}</p>{error&&<div className="live-error" role="alert">{error}</div>}{dock.mode==='result'?<ScoreEditor m={m} busy={busy} run={(fn,ok)=>void run(fn,ok).then(done=>{if(done)setDock(null)})}/>:<ScheduleEditor m={m} busy={busy} run={(fn,ok)=>void run(fn,ok).then(done=>{if(done)setDock(null)})}/>}</AppDialog>})()}
 {results&&draw.format==='round_robin'&&<div className="draw-standings"><h3>Standings</h3>{results.standings!.length?<table><thead><tr><th>Player</th><th>P</th><th>W</th><th>D</th><th>L</th><th>Pts</th></tr></thead><tbody>{results.standings!.map(s=><tr key={s.player_id}><td>{s.name}</td><td>{s.played}</td><td>{s.won}</td><td>{s.drawn}</td><td>{s.lost}</td><td><b>{s.points}</b></td></tr>)}</tbody></table>:<p className="live-muted">No results recorded yet.</p>}{results.complete&&<p className="live-success" role="status">All rounds complete.</p>}</div>}
 {results&&draw.format==='single_elimination'&&results.complete&&results.champion&&<p className="live-success" role="status">Champion: <b>{results.champion}</b></p>}
 </>}
 </section>}
