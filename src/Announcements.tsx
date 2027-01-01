import {useCallback,useEffect,useState} from 'react';
import {api} from './LiveWorkspace';
import {KitFormSelect} from './KitPickers';
type Row={id:string;title:string;body:string;audience:string;academy_name:string;author_name:string;created_at:string};
export function Announcements({canPost}:{canPost:boolean}){
 const [rows,setRows]=useState<Row[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{try{setRows((await api('/announcements')).announcements)}catch(e){setError(e instanceof Error?e.message:'Could not load announcements.')}},[]);
 useEffect(()=>{void load()},[load]);
 return <section className="live-form-card live-wide-form"><h2>Academy announcements</h2>
  <p className="live-muted">Only your academy sees these. Players and parents see notices meant for them.</p>
  {error&&<div className="live-error" role="alert">{error}</div>}
  {canPost&&<form onSubmit={e=>{e.preventDefault();const f=e.currentTarget;const d=new FormData(f);setBusy(true);void api('/announcements','POST',{title:String(d.get('title')||''),body:String(d.get('body')||''),audience:String(d.get('audience')||'academy')}).then(async()=>{f.reset();await load()}).catch(err=>setError(err instanceof Error?err.message:'Could not post.')).finally(()=>setBusy(false))}}>
   <label>Title<input name="title" required minLength={2} maxLength={140} placeholder="Batch timing change"/></label>
   <label>Message<textarea name="body" maxLength={4000} rows={3} placeholder="Write the update clearly"/></label>
   <KitFormSelect label="Who sees it" name="audience" defaultValue="academy" options={[{value:'academy',label:'Whole academy'},{value:'players',label:'Players'},{value:'parents',label:'Parents'},{value:'coaches',label:'Coaches'}]}/>
   <button className="button primary" disabled={busy}>{busy?'Posting…':'Post announcement'}</button></form>}
  <div className="live-record-grid" style={{marginTop:16}}>{rows.map(r=><article className="live-record" key={r.id}>
   <span className="ui-chip green">{r.audience}</span><h3>{r.title}</h3>{r.body&&<p>{r.body}</p>}
   <p className="live-muted">{r.academy_name} · {r.author_name} · {new Date(r.created_at).toLocaleDateString()}</p></article>)}
   {!rows.length&&<p className="live-muted">No announcements yet.</p>}</div></section>;
}
