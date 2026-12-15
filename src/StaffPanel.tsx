import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';

/* Who runs this event: co-organisers, and umpires who own the scores at one
   table. An assignment grants the event's operating rights without changing
   anyone's account role. */

type Staff={id:string;user_id:string;role:'co_organiser'|'umpire';court_id:string|null;display_name:string;email:string;court_name:string|null};
type Court={id:string;name:string;venue_name:string};
type Payload={staff:Staff[];courts:Court[]};

export function StaffPanel({tournamentId,canManage,onCount}:{tournamentId:string;canManage:boolean;onCount:(n:number)=>void}){
 const [data,setData]=useState<Payload|null>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [email,setEmail]=useState(''),[role,setRole]=useState<'co_organiser'|'umpire'>('umpire'),[court,setCourt]=useState('');

 async function load(){const d=await api('/tournaments/'+tournamentId+'/staff') as Payload;setData(d);onCount(d.staff.length)}
 async function run(fn:()=>Promise<void>,ok?:string){setBusy(true);setError('');try{await fn();await load();if(ok)setError(ok)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 useEffect(()=>{void load().catch(e=>setError((e as Error).message))},[tournamentId]);

 if(!data)return <div className="tour-ws-staff"><p className="live-muted">{error||'Reading the team…'}</p></div>;
 const organisers=data.staff.filter(s=>s.role==='co_organiser'),umpires=data.staff.filter(s=>s.role==='umpire');
 return <div className="tour-ws-staff">
  <div className="tour-page-card-head"><h2>Who runs this event</h2><span className="tour-page-counts">{organisers.length} {organisers.length===1?'co-organiser':'co-organisers'} · {umpires.length} {umpires.length===1?'umpire':'umpires'}</span></div>
  {error?<p className="live-notice" role="status">{error}</p>:null}
  {!data.staff.length?<p className="live-muted">Only you run this event today. Add a co-organiser to share the work, or an umpire per table so each table enters its own scores.</p>:
   <ul className="tour-ws-staff-list">{data.staff.map(s=><li key={s.id}>
    <span><b>{s.display_name}</b><small>{s.email}</small></span>
    <span className="ui-chip">{s.role==='co_organiser'?'Co-organiser':`Umpire · ${s.court_name||'any table'}`}</span>
    {canManage?<button type="button" className="live-danger" disabled={busy} onClick={()=>void run(async()=>{await api('/staff/'+s.id,'DELETE')},'Assignment removed.')}>Remove</button>:null}
   </li>)}</ul>}
  {canManage?<div className="tour-ws-staff-add">
   <input aria-label="Person's email" placeholder="Their account email" maxLength={200} value={email} onChange={e=>setEmail(e.target.value)}/>
   <select aria-label="Role" value={role} onChange={e=>setRole(e.target.value as 'co_organiser'|'umpire')}>
    <option value="umpire">Umpire</option>
    <option value="co_organiser">Co-organiser</option>
   </select>
   {role==='umpire'?<select aria-label="Table" value={court} onChange={e=>setCourt(e.target.value)}>
    <option value="">Any table</option>
    {data.courts.map(c=><option key={c.id} value={c.id}>{c.venue_name} · {c.name}</option>)}
   </select>:null}
   <button type="button" className="button primary" disabled={busy||!email.trim()} onClick={()=>void run(async()=>{
    await api('/tournaments/'+tournamentId+'/staff','POST',{email:email.trim(),role,court_id:role==='umpire'&&court?court:null});
    setEmail('');setCourt('')},'Added to this event.')}>Add</button>
  </div>:null}
  {!data.courts.length&&role==='umpire'?<p className="live-muted">Add tables in Settings → Venues first if an umpire should be tied to one table.</p>:null}
 </div>;
}
