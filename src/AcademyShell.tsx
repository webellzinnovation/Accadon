import {useEffect,useState} from 'react';
import {KitIcon} from './KitIcon';
import {KitSelect} from './KitPickers';
import {AppDateInput} from './AppDateInput';

/* The academy shell: the four things an academy opens the app for every day.
   Players already lives in AcademyPages; these are the other three, on the
   tables the product already has (batches, batch_members, attendance_records,
   academy_packages, player_packages). Everything here reads and writes the real
   API - nothing is a fixture. Where the record does not hold something yet, the
   screen says so instead of inventing it. */

type Batch={id:string;name:string;days:string[]|string|null;starts_at?:string|null;ends_at?:string|null;coach_name?:string|null;members?:number;level?:string|null;active?:boolean};
type Member={id:string;profile_id:string;name:string;status?:string};
type Player={id:string;name:string;status?:string;plan?:string|null;fee_paise?:number|null;due_paise?:number|null;sessions_used?:number|null;sessions_total?:number|null};

const api=async(path:string,method='GET',body?:unknown)=>{
 const r=await fetch(import.meta.env.BASE_URL+'api/live'+path,{method,credentials:'include',headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
 const j=await r.json().catch(()=>({}));
 if(!r.ok)throw new Error((j as {error?:string}).error||`Request failed (${r.status})`);
 return j;
};
const inr=(p?:number|null)=>p==null?'—':'₹'+(p/100).toLocaleString('en-IN');
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

/* ---------- batches ---------- */
export function BatchesPage(){
 const [rows,setRows]=useState<Batch[]|null>(null),[err,setErr]=useState(''),[open,setOpen]=useState(false),[busy,setBusy]=useState(false);
 const load=async()=>{try{const r=await api('/batches') as {batches?:Batch[]};setRows(r.batches||[])}catch(e){setErr((e as Error).message)}};
 useEffect(()=>{void load()},[]);
 const create=async(f:FormData)=>{
  setBusy(true);setErr('');
  try{
   const days=DAYS.filter(d=>f.get(d));
   await api('/batches','POST',{name:String(f.get('name')||'').trim(),days,starts_at:String(f.get('starts_at')||'')||null,ends_at:String(f.get('ends_at')||'')||null});
   setOpen(false);await load();
  }catch(e){setErr((e as Error).message)}finally{setBusy(false)}
 };
 return <section className="tour-page-card academy-shell">
  <div className="tour-page-card-head"><h2>Batches</h2><span className="tour-page-counts">{rows?`${rows.length} ${rows.length===1?'batch':'batches'}`:'Loading…'}</span></div>
  {err&&<p className="live-error" role="alert">{err}</p>}
  <div className="academy-shell-actions"><button type="button" className="button primary" onClick={()=>setOpen(v=>!v)}>{open?'Close':'+ New batch'}</button></div>
  {open&&<form className="tf academy-shell-form" onSubmit={e=>{e.preventDefault();void create(new FormData(e.currentTarget))}}>
   <label>Batch name<input name="name" required minLength={2} placeholder="Evening beginners"/></label>
   <fieldset><legend>Days</legend><div className="academy-day-row">{DAYS.map(d=><label key={d}><input type="checkbox" name={d}/> {d}</label>)}</div></fieldset>
   <label>Starts<input type="time" name="starts_at"/></label>
   <label>Ends<input type="time" name="ends_at"/></label>
   <button className="button primary" disabled={busy}>{busy?'Saving…':'Create batch'}</button>
  </form>}
  {rows&&!rows.length&&<p className="live-muted">No batches yet. A batch is a group with its own days and time; players are added to it, and attendance is marked against it.</p>}
  {!!rows?.length&&<div className="academy-batch-grid">{rows.map(b=><article key={b.id} className="academy-batch-card">
   <div className="academy-batch-head"><b>{b.name}</b><span className="academy-chip">{b.members??0} {(b.members??0)===1?'player':'players'}</span></div>
   <p className="academy-batch-time"><KitIcon name="clock"/>{Array.isArray(b.days)?b.days.join(', '):(b.days||'Days not set')}{b.starts_at&&b.ends_at?` · ${b.starts_at} – ${b.ends_at}`:''}</p>
   {b.coach_name?<p className="live-muted">Coach {b.coach_name}</p>:null}
  </article>)}</div>}
 </section>;
}

/* ---------- attendance ---------- */
export function AttendancePage(){
 const [batches,setBatches]=useState<Batch[]>([]),[batch,setBatch]=useState(''),[date,setDate]=useState(new Date().toISOString().slice(0,10));
 const [members,setMembers]=useState<Member[]|null>(null),[marks,setMarks]=useState<Record<string,string>>({});
 const [err,setErr]=useState(''),[saved,setSaved]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{void (async()=>{try{const r=await api('/batches') as {batches?:Batch[]};const list=r.batches||[];setBatches(list);if(list[0])setBatch(list[0].id)}catch(e){setErr((e as Error).message)}})()},[]);
 useEffect(()=>{if(!batch)return;void (async()=>{
  setMembers(null);setSaved('');setErr('');
  try{
   const m=await api(`/batches/${batch}/members`) as {members?:Member[]};
   const list=(m.members||[]);
   setMembers(list);
   const a=await api(`/batches/${batch}/attendance?date=${date}`) as {marks?:{profile_id:string;status:string}[]};
   const next:Record<string,string>={};
   for(const x of a.marks||[])next[x.profile_id]=x.status;
   setMarks(next);
  }catch(e){setErr((e as Error).message);setMembers([])}
 })()},[batch,date]);
 const save=async()=>{
  setBusy(true);setErr('');setSaved('');
  try{
   await api(`/batches/${batch}/attendance`,'PUT',{date,slot:'morning',marks:Object.entries(marks).map(([profile_id,status])=>({profile_id,status}))});
   setSaved('Attendance saved for '+date+'.');
  }catch(e){setErr((e as Error).message)}finally{setBusy(false)}
 };
 const present=Object.values(marks).filter(s=>s==='present').length;
 return <section className="tour-page-card academy-shell">
  <div className="tour-page-card-head"><h2>Attendance</h2><span className="tour-page-counts">{members?`${present} of ${members.length} present`:'Loading…'}</span></div>
  {err&&<p className="live-error" role="alert">{err}</p>}
  {saved&&<p className="live-success" role="status">{saved}</p>}
  <div className="academy-shell-actions">
   <div className="academy-inline"><KitSelect label="Batch" value={batch} options={batches.map(b=>({value:b.id,label:b.name}))} onChange={setBatch}/></div>
   <div className="academy-inline"><AppDateInput value={date} onChange={e=>setDate(e.target.value)} aria-label="Attendance date"/></div>
  </div>
  {!batches.length&&<p className="live-muted">No batches yet, so there is nothing to mark. Create a batch first.</p>}
  {members&&!members.length&&<p className="live-muted">This batch has no players in it yet.</p>}
  {!!members?.length&&<div className="academy-attend-list">{members.map(m=><div key={m.profile_id} className="academy-attend-row">
   <b>{m.name}</b>
   <div className="academy-attend-toggle" role="group" aria-label={`Attendance for ${m.name}`}>
    {['present','absent'].map(s=><button key={s} type="button" aria-pressed={marks[m.profile_id]===s} className={marks[m.profile_id]===s?'is-on':''} onClick={()=>setMarks(v=>({...v,[m.profile_id]:s}))}>{s==='present'?'Came':'Missed'}</button>)}
   </div>
  </div>)}</div>}
  {!!members?.length&&<div className="academy-shell-actions"><button type="button" className="button primary" disabled={busy} onClick={()=>void save()}>{busy?'Saving…':'Save attendance'}</button></div>}
 </section>;
}

/* ---------- fees ---------- */
export function FeesPage(){
 const [rows,setRows]=useState<Player[]|null>(null),[err,setErr]=useState(''),[notice,setNotice]=useState('');
 useEffect(()=>{void (async()=>{try{const r=await api('/academy/players') as {players?:Player[]};setRows(r.players||[])}catch(e){setErr((e as Error).message)}})()},[]);
 const owing=(rows||[]).filter(p=>(p.due_paise??0)>0);
 const paid=(rows||[]).filter(p=>(p.due_paise??0)<=0);
 const total=owing.reduce((n,p)=>n+(p.due_paise||0),0);
 return <section className="tour-page-card academy-shell">
  <div className="tour-page-card-head"><h2>Fees</h2><span className="tour-page-counts">{inr(total)} due</span></div>
  {err&&<p className="live-error" role="alert">{err}</p>}
  {notice&&<p className="live-success" role="status">{notice}</p>}
  {rows&&<div className="academy-fee-summary">
   <div><b>{owing.length}</b><span>owing</span></div>
   <div><b>{paid.length}</b><span>settled</span></div>
   <div><b>{inr(total)}</b><span>outstanding</span></div>
  </div>}
  {rows&&!rows.length&&<p className="live-muted">No players on the books yet.</p>}
  {!!owing.length&&<table className="tour-page-table"><thead><tr><th>Player</th><th>Plan</th><th>Due</th><th>Payment link</th></tr></thead><tbody>
   {owing.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.plan||'No plan'}</td><td>{inr(p.due_paise)}</td>
    <td><button type="button" className="live-secondary" onClick={()=>setNotice(`Payment links are not connected yet, so nothing was sent to ${p.name}. The reminder is yours to send until the payment provider is live.`)}>Send link</button></td></tr>)}
  </tbody></table>}
  {!!paid.length&&<p className="live-muted">{paid.length} {paid.length===1?'player is':'players are'} settled.</p>}
 </section>;
}
