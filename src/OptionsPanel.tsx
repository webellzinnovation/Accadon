import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';

/* Registration rules that are enforced, not just displayed: whether an entry is
   accepted on arrival, and how many categories one player may enter. The entry
   route reads both, so what is set here is what happens. */

type Options={auto_accept:boolean;entry_limit_per_player:number};

export function OptionsPanel({tournamentId,canManage,onNote}:{tournamentId:string;canManage:boolean;onNote:(s:string)=>void}){
 const [opt,setOpt]=useState<Options|null>(null);
 const [auto,setAuto]=useState(false),[limit,setLimit]=useState('0');
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);

 function describe(o:Options){
  const parts=[o.auto_accept?'entries accepted on arrival':'entries wait for approval'];
  parts.push(o.entry_limit_per_player?`${o.entry_limit_per_player} ${o.entry_limit_per_player===1?'entry':'entries'} per player`:'no entry limit');
  return parts.join(' · ');
 }
 async function load(){
  const o=await api('/tournaments/'+tournamentId+'/options') as Options;
  setOpt(o);setAuto(o.auto_accept);setLimit(String(o.entry_limit_per_player));onNote(describe(o));
 }
 useEffect(()=>{void load().catch(e=>setError((e as Error).message))},[tournamentId]);

 if(!opt)return <div className="tour-ws-options"><p className="live-muted">{error||'Reading the rules…'}</p></div>;
 return <div className="tour-ws-options">
  <div className="tour-page-card-head"><h2>More options</h2><span className="tour-page-counts">{describe(opt)}</span></div>
  {error?<p className="live-notice" role="status">{error}</p>:null}
  <div className="tour-ws-option-row">
   <label className="tour-ws-check"><input type="checkbox" checked={auto} disabled={!canManage} onChange={e=>setAuto(e.target.checked)}/><span><b>Accept entries automatically</b><small>On, every entry is accepted as it arrives. Off, each entry waits for your decision in Participants.</small></span></label>
  </div>
  <div className="tour-ws-option-row">
   <label htmlFor="tour-entry-limit"><b>Entries one player may take</b><small>Counts the categories one player has entered in this event. 0 means no limit.</small></label>
   <input id="tour-entry-limit" type="number" min={0} max={20} value={limit} disabled={!canManage} onChange={e=>setLimit(e.target.value)}/>
  </div>
  {canManage?<div className="tour-ws-option-actions">
   <button type="button" className="button primary" disabled={busy} onClick={()=>void (async()=>{
    setBusy(true);setError('');
    try{const r=await api('/tournaments/'+tournamentId+'/options','PATCH',{auto_accept:auto,entry_limit_per_player:Number(limit)||0}) as Options;setOpt(r);onNote(describe(r));setError('Saved. The entry form follows these rules from now on.')}
    catch(e){setError((e as Error).message)}finally{setBusy(false)}
   })()}>{busy?'Saving…':'Save rules'}</button>
  </div>:null}
 </div>;
}
