import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';

/* Branding and sponsors: what this event looks like on its public page. Colours
   and the logo belong to the event, not the academy; sponsors are records with
   a placement so the public page can put them where the organiser chose. */

type Branding={brand_primary:string;brand_accent:string;brand_logo:string|null;sponsors:Sponsor[]};
type Sponsor={id:string;name:string;url:string;logo:string|null;placement:'header'|'footer'|'court';position:number};

const readFile=(f:File)=>new Promise<string>((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result));r.onerror=()=>rej(new Error('Could not read that file.'));r.readAsDataURL(f)});

export function BrandingPanel({tournamentId,canManage,onNote}:{tournamentId:string;canManage:boolean;onNote:(s:string)=>void}){
 const [b,setB]=useState<Branding|null>(null);
 const [primary,setPrimary]=useState('#7b46f8'),[accent,setAccent]=useState('#ff7a1a'),[logo,setLogo]=useState<string|null>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);

 async function load(){const d=await api('/tournaments/'+tournamentId+'/branding') as Branding;setB(d);setPrimary(d.brand_primary||'#7b46f8');setAccent(d.brand_accent||'#ff7a1a');setLogo(d.brand_logo);onNote(d.brand_primary||d.brand_logo?'Set for this event':'Using the Accadon colours')}
 useEffect(()=>{void load().catch(e=>setError((e as Error).message))},[tournamentId]);
 if(!b)return <div className="tour-ws-brand"><p className="live-muted">{error||'Reading branding…'}</p></div>;
 return <div className="tour-ws-brand">
  <div className="tour-page-card-head"><h2>Branding</h2><span className="tour-page-counts">{b.brand_primary||b.brand_logo?'Set for this event':'Accadon colours'}</span></div>
  {error?<p className="live-notice" role="status">{error}</p>:null}
  <div className="tour-ws-brand-row">
   <label>Primary colour<input type="color" value={primary} disabled={!canManage} onChange={e=>setPrimary(e.target.value)}/></label>
   <label>Accent colour<input type="color" value={accent} disabled={!canManage} onChange={e=>setAccent(e.target.value)}/></label>
   <label className="tour-ws-logo">Logo
    {logo?<img src={logo} alt="Event logo"/>:<span className="live-muted">No logo yet</span>}
    {canManage?<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void readFile(f).then(setLogo).catch(err=>setError(err.message))}}/>:null}
   </label>
  </div>
  {canManage?<div className="tour-ws-option-actions">
   {logo?<button type="button" className="live-danger" disabled={busy} onClick={()=>setLogo(null)}>Remove logo</button>:null}
   <button type="button" className="button primary" disabled={busy} onClick={()=>void (async()=>{
    setBusy(true);setError('');
    try{const r=await api('/tournaments/'+tournamentId+'/branding','PATCH',{brand_primary:primary,brand_accent:accent,brand_logo:logo}) as Branding;setB({...b,...r});onNote('Set for this event');setError('Saved. The public page uses these colours and this logo.')}
    catch(e){setError((e as Error).message)}finally{setBusy(false)}
   })()}>{busy?'Saving…':'Save branding'}</button>
  </div>:null}
 </div>;
}

export function SponsorsPanel({tournamentId,canManage,onCount}:{tournamentId:string;canManage:boolean;onCount:(n:number)=>void}){
 const [list,setList]=useState<Sponsor[]|null>(null);
 const [name,setName]=useState(''),[url,setUrl]=useState(''),[placement,setPlacement]=useState<'header'|'footer'|'court'>('footer'),[logo,setLogo]=useState<string|null>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function load(){const d=await api('/tournaments/'+tournamentId+'/branding') as Branding;setList(d.sponsors);onCount(d.sponsors.length)}
 async function run(fn:()=>Promise<void>,ok?:string){setBusy(true);setError('');try{await fn();await load();if(ok)setError(ok)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 useEffect(()=>{void load().catch(e=>setError((e as Error).message))},[tournamentId]);
 if(!list)return <div className="tour-ws-sponsors"><p className="live-muted">{error||'Reading sponsors…'}</p></div>;
 return <div className="tour-ws-sponsors">
  <div className="tour-page-card-head"><h2>Sponsors</h2><span className="tour-page-counts">{list.length} {list.length===1?'sponsor':'sponsors'}</span></div>
  {error?<p className="live-notice" role="status">{error}</p>:null}
  {!list.length?<p className="live-muted">No sponsors yet. Add one and choose where it shows on the public page: the header, the footer, or beside the courts.</p>:
   <ul className="tour-ws-sponsor-list">{list.map(s=><li key={s.id}>
    {s.logo?<img src={s.logo} alt={s.name}/>:<span className="tour-ws-sponsor-mono">{s.name.slice(0,2).toUpperCase()}</span>}
    <span className="tour-ws-sponsor-main"><b>{s.name}</b>{s.url?<small>{s.url}</small>:null}</span>
    <span className="ui-chip">{s.placement}</span>
    {canManage?<select aria-label={'Placement for '+s.name} value={s.placement} disabled={busy} onChange={e=>void run(async()=>{await api('/sponsors/'+s.id,'PATCH',{placement:e.target.value})},'Placement saved.')}>
     <option value="header">Header</option><option value="footer">Footer</option><option value="court">Beside the courts</option>
    </select>:null}
    {canManage?<button type="button" className="live-danger" disabled={busy} onClick={()=>void run(async()=>{await api('/sponsors/'+s.id,'DELETE')},'Sponsor removed.')}>Remove</button>:null}
   </li>)}</ul>}
  {canManage?<div className="tour-ws-sponsor-add">
   <input aria-label="Sponsor name" placeholder="Sponsor name" maxLength={120} value={name} onChange={e=>setName(e.target.value)}/>
   <input aria-label="Sponsor link" placeholder="https://… (optional)" maxLength={300} value={url} onChange={e=>setUrl(e.target.value)}/>
   <select aria-label="Sponsor placement" value={placement} onChange={e=>setPlacement(e.target.value as 'header'|'footer'|'court')}>
    <option value="header">Header</option><option value="footer">Footer</option><option value="court">Beside the courts</option>
   </select>
   <input aria-label="Sponsor logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void readFile(f).then(setLogo).catch(err=>setError(err.message))}}/>
   <button type="button" className="button primary" disabled={busy||!name.trim()} onClick={()=>void run(async()=>{
    await api('/tournaments/'+tournamentId+'/sponsors','POST',{name:name.trim(),url:url.trim(),placement,logo});
    setName('');setUrl('');setLogo(null)},'Sponsor added.')}>Add sponsor</button>
  </div>:null}
 </div>;
}
