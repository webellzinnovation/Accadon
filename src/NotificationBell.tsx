import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';

/* One bell in every workspace. The count is the unread number; opening it lists
   what happened, which event or player it concerns, and when. Tapping an item
   marks it read and opens the exact page it is about, so the bell is a way to
   get somewhere rather than a second inbox. */

type Notice={id:string;kind:string;title:string;body:string;link:string|null;read_at:string|null;created_at:string;actor_name?:string|null;subject?:string|null;event_at?:string|null;text?:string};

const when=(iso:string)=>{const d=new Date(iso),now=Date.now(),mins=Math.round((now-d.getTime())/60000);if(mins<1)return 'just now';if(mins<60)return `${mins} min ago`;if(mins<1440)return `${Math.round(mins/60)} h ago`;return d.toLocaleDateString(undefined,{day:'numeric',month:'short'})};
const go=(link:string)=>{if(link.startsWith('#')){window.location.hash=link}else{window.location.assign(link)}};

const dayOf=(iso:string)=>{const d=new Date(iso),t=new Date();const same=(a:Date,b:Date)=>a.toDateString()===b.toDateString();if(same(d,t))return 'Today';const y=new Date(t);y.setDate(t.getDate()-1);if(same(d,y))return 'Yesterday';return d.toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})};
/* a notification list groups by day so a long column reads as a timeline, not one run */
const groupByDay=(rows:Notice[])=>{const out:{day:string;rows:Notice[]}[]=[];for(const r of rows){const day=dayOf(r.created_at);const last=out[out.length-1];if(last&&last.day===day)last.rows.push(r);else out.push({day,rows:[r]})}return out};

export function NotificationBell(){
 const [count,setCount]=useState(0),[open,setOpen]=useState(false),[rows,setRows]=useState<Notice[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function loadCount(){try{const r=await api('/notifications/unread-count') as {unread:number};setCount(r.unread||0)}catch{/* a quiet bell beats an error banner */}}
 async function openPanel(){setOpen(true);setBusy(true);setError('');try{const r=await api('/notifications') as {notifications:Notice[]};setRows(r.notifications||[])}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function tap(n:Notice){
  if(!n.read_at){try{await api('/notifications/'+n.id+'/read','POST',{});setCount(c=>Math.max(0,c-1));setRows(rs=>rs.map(r=>r.id===n.id?{...r,read_at:new Date().toISOString()}:r))}catch{/* the item still opens */}}
  setOpen(false);if(n.link)go(n.link);
 }
 async function readAll(){setBusy(true);setError('');try{await api('/notifications/read-all','POST',{});setCount(0);setRows(rs=>rs.map(r=>({...r,read_at:r.read_at||new Date().toISOString()})))}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 useEffect(()=>{void loadCount();const t=setInterval(()=>void loadCount(),60000);return()=>clearInterval(t)},[]);
 return <div className="notif">
  <button type="button" className="notif-button" aria-expanded={open} aria-label={count?`Notifications, ${count} unread`:'Notifications'} onClick={()=>{if(open){setOpen(false)}else{void openPanel()}}}>
   <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 2 6H4c.5-.5 2-2 2-6Z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>{count>0&&<b className="notif-count">{count>9?'9+':count}</b>}
  </button>
  {open&&<div className="notif-panel" role="dialog" aria-label="Notifications">
   <div className="notif-head"><b>Notifications</b><button type="button" className="live-secondary" disabled={busy||!count} onClick={()=>void readAll()}>Mark all read</button></div>
   {error?<p className="live-error" role="alert">{error}</p>:null}
   {busy&&!rows.length?<p className="live-muted" role="status">Reading…</p>:null}
   {!busy&&!error&&!rows.length?<div className="live-empty"><h3>Nothing yet</h3><p>Entries, results, fixtures and payments land here as they happen.</p></div>:null}
   {rows.length?<div className="notif-groups">{groupByDay(rows).map(g=><section key={g.day} className="notif-group">
    <h3 className="notif-day">{g.day}</h3>
    <ul className="notif-list">{g.rows.map(n=><li key={n.id}>
     <button type="button" className={'notif-item'+(n.read_at?'':' unread')} onClick={()=>void tap(n)}>
      <small className="notif-kind">{n.title}</small>
      <span className="notif-value">{n.actor_name||n.text||n.body}</span>
      <small className="notif-meta">{[n.subject,when(n.event_at||n.created_at)].filter(Boolean).join(' · ')}</small>
     </button>
    </li>)}</ul>
   </section>)}</div>:null}
  </div>}
 </div>;
}
