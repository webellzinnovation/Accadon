import {useEffect,useState} from 'react';
import {KitSelect} from './KitPickers';
import {api} from './LiveWorkspace';
import {usePopOnChange} from './kit/Motion';

/* Gallery, Streams and Finances. Each one adds a record, shows it, and survives a
   reload; the stream state and the fee ledger also reach the public page. */

/* a fee status marks a real change: paid, waived or pending, the chip pops when it moves */
function PayChip({status}:{status:string}){
 const pop=usePopOnChange(status);
 return <span className={'ui-chip '+(status==='paid'?'green':status==='waived'?'':'amber')+(pop?' is-pop':'')}>{status}</span>;
}
const inr=(p:number)=>'₹'+(p/100).toLocaleString('en-IN');
const readFile=(f:File)=>new Promise<string>((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result));r.onerror=()=>rej(new Error('Could not read that file.'));r.readAsDataURL(f)});

type Media={id:string;url:string;image:string|null;caption:string;published:boolean;venue_court_id:string|null};
type Stream={id:string;label:string;url:string;state:'live'|'upcoming'|'offline';venue_court_id:string|null};
type Court={id:string;name:string};
type Money={id:string;kind:'entry_fee'|'prize_payout'|'other';label:string;amount_paise:number;status:'due'|'paid'|'waived';method:string;reference:string;participant_name?:string|null;player_name?:string|null};
type Totals={due:number;paid:number;owed_prizes:number};

function useLoad<T>(path:string){const [data,setData]=useState<T|null>(null);const [error,setError]=useState('');
 const load=async()=>{try{setData(await api(path) as T)}catch(e){setError((e as Error).message)}};
 useEffect(()=>{void load()},[path]);
 return {data,error,setError,load};}

export function GalleryPanel({tournamentId,canManage,courts,onCount}:{tournamentId:string;canManage:boolean;courts:Court[];onCount:(n:number)=>void}){
 const {data,error,setError,load}=useLoad<{media:Media[]}>(`/tournaments/${tournamentId}/gallery`);
 const [caption,setCaption]=useState(''),[url,setUrl]=useState(''),[image,setImage]=useState<string|null>(null),[busy,setBusy]=useState(false);
 useEffect(()=>{if(data)onCount(data.media.length)},[data]);
 async function run(fn:()=>Promise<void>,ok?:string){setBusy(true);setError('');try{await fn();await load();if(ok)setError(ok)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 if(!data)return <section className="tour-page-card"><h2>Gallery</h2><p className="live-muted">{error||'Reading photos…'}</p></section>;
 return <section className="tour-page-card"><div className="tour-page-card-head"><h2>Gallery</h2><span className="tour-page-counts">{data.media.length} {data.media.length===1?'photo':'photos'} · {data.media.filter(m=>m.published).length} on the public page</span></div>
  {error?<p className="live-notice" role="status">{error}</p>:null}
  {!data.media.length?<div className="tour-ws-empty"><b>No photos yet</b><p>Add the first one below: a photo from this device, or a link to one. Photos marked on show appear on the public tournament page.</p></div>:
   <ul className="tour-ws-gallery">{data.media.map(m=><li key={m.id}>
    {m.image?<img src={m.image} alt={m.caption||'Tournament photo'}/>:<a href={m.url} target="_blank" rel="noreferrer">{m.url.replace(/^https?:\/\//,'').slice(0,40)}</a>}
    <span className="tour-ws-gallery-cap">{m.caption||'No caption'}</span>
    {canManage?<div className="tour-ws-gallery-actions">
     <button type="button" className="live-secondary" disabled={busy} onClick={()=>void run(async()=>{await api('/media/'+m.id,'PATCH',{published:!m.published})},m.published?'Hidden from the public page.':'On show on the public page.')}>{m.published?'Hide':'Show'}</button>
     <button type="button" className="live-danger" disabled={busy} onClick={()=>void run(async()=>{await api('/media/'+m.id,'DELETE')},'Photo removed.')}>Remove</button>
    </div>:null}
   </li>)}</ul>}
  {canManage?<div className="tour-ws-media-add">
   <input aria-label="Photo caption" placeholder="Caption" maxLength={200} value={caption} onChange={e=>setCaption(e.target.value)}/>
   <input aria-label="Photo link" placeholder="Link to a photo (optional)" maxLength={500} value={url} onChange={e=>setUrl(e.target.value)}/>
   <input aria-label="Photo file" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void readFile(f).then(setImage).catch(err=>setError(err.message))}}/>
   <button type="button" className="button primary" disabled={busy||(!image&&!url.trim())} onClick={()=>void run(async()=>{
    const pasted=/^data:image\//i.test(url.trim());
    await api('/tournaments/'+tournamentId+'/media','POST',{caption:caption.trim(),url:pasted?'':url.trim(),image:image||(pasted?url.trim():null)});
    setCaption('');setUrl('');setImage(null)},'Photo added.')}>Add photo</button>
  </div>:null}
 </section>;
}

export function StreamsPanel({tournamentId,canManage,courts,onCount}:{tournamentId:string;canManage:boolean;courts:Court[];onCount:(n:number)=>void}){
 const {data,error,setError,load}=useLoad<{streams:Stream[]}>(`/tournaments/${tournamentId}/gallery`);
 const [label,setLabel]=useState(''),[url,setUrl]=useState(''),[court,setCourt]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{if(data)onCount(data.streams.length)},[data]);
 async function run(fn:()=>Promise<void>,ok?:string){setBusy(true);setError('');try{await fn();await load();if(ok)setError(ok)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 if(!data)return <section className="tour-page-card"><h2>Streams</h2><p className="live-muted">{error||'Reading streams…'}</p></section>;
 const live=data.streams.filter(s=>s.state==='live');
 return <section className="tour-page-card"><div className="tour-page-card-head"><h2>Streams</h2><span className="tour-page-counts">{live.length?`${live.length} live now`:`${data.streams.length} links`}</span></div>
  {error?<p className="live-notice" role="status">{error}</p>:null}
  {!data.streams.length?<div className="tour-ws-empty"><b>No streams yet</b><p>Add the link to your live stream, then set it live when you go on air. A live stream shows on the public page with a watch button.</p></div>:
   <ul className="tour-ws-streams">{data.streams.map(s=><li key={s.id}>
    <span className={'ui-chip '+(s.state==='live'?'green':'')}>{s.state}</span>
    <span className="tour-ws-stream-main"><b>{s.label||'Stream'}</b><small>{s.url}</small></span>
    {canManage?<div className="tour-ws-stream-actions">
     {s.state!=='live'?<button type="button" className="button primary" disabled={busy} onClick={()=>void run(async()=>{await api('/streams/'+s.id,'PATCH',{state:'live'})},'Live now. The public page shows it.')}>Go live</button>:
      <button type="button" className="live-secondary" disabled={busy} onClick={()=>void run(async()=>{await api('/streams/'+s.id,'PATCH',{state:'offline'})},'Stream taken off air.')}>End stream</button>}
     <button type="button" className="live-danger" disabled={busy} onClick={()=>void run(async()=>{await api('/streams/'+s.id,'DELETE')},'Stream removed.')}>Remove</button>
    </div>:null}
   </li>)}</ul>}
  {canManage?<div className="tour-ws-media-add">
   <input aria-label="Stream label" placeholder="Court 1 live" maxLength={120} value={label} onChange={e=>setLabel(e.target.value)}/>
   <input aria-label="Stream link" placeholder="https://youtube.com/live/…" maxLength={500} value={url} onChange={e=>setUrl(e.target.value)}/>
   {courts.length?<KitSelect label="Stream court" value={court} options={[{value:'',label:'Any court'},...courts.map(c=>({value:c.id,label:c.name}))]} onChange={setCourt}/>:null}
   <button type="button" className="button primary" disabled={busy||!url.trim()} onClick={()=>void run(async()=>{await api('/tournaments/'+tournamentId+'/streams','POST',{label:label.trim(),url:url.trim(),venue_court_id:court||null});setLabel('');setUrl('');setCourt('')},'Stream added. Set it live when you go on air.')}>Add stream</button>
  </div>:null}
 </section>;
}

export function FinancesPanel({tournamentId,canManage,onTotals}:{tournamentId:string;canManage:boolean;onTotals:(t:Totals)=>void}){
 const {data,error,setError,load}=useLoad<{entries:Money[];totals:Totals}>(`/tournaments/${tournamentId}/finances`);
 const [kind,setKind]=useState<'entry_fee'|'prize_payout'|'other'>('entry_fee'),[label,setLabel]=useState(''),[amount,setAmount]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{if(data)onTotals(data.totals)},[data]);
 async function run(fn:()=>Promise<void>,ok?:string){setBusy(true);setError('');try{await fn();await load();if(ok)setError(ok)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 if(!data)return <section className="tour-page-card"><h2>Finances</h2><p className="live-muted">{error||'Reading the ledger…'}</p></section>;
 const t=data.totals;
 return <section className="tour-page-card"><div className="tour-page-card-head"><h2>Finances</h2><span className="tour-page-counts">{inr(t.paid)} received · {inr(t.due)} due</span></div>
  {error?<p className="live-notice" role="status">{error}</p>:null}
  <dl className="tour-ws-facts"><div><dt>Received</dt><dd>{inr(t.paid)}</dd></div><div><dt>Still due</dt><dd>{inr(t.due)}</dd></div><div><dt>Prizes owed</dt><dd>{inr(t.owed_prizes)}</dd></div></dl>
  {!data.entries.length?<div className="tour-ws-empty"><b>No money recorded yet</b><p>Record an entry fee you received, or a prize you owe. The totals above follow what you record, and nothing is charged automatically.</p></div>:
   <div className="tour-page-table"><table><thead><tr><th>What</th><th>Kind</th><th>Amount</th><th>Status</th>{canManage?<th>Action</th>:null}</tr></thead><tbody>{data.entries.map(e=><tr key={e.id}>
    <th>{e.label||e.participant_name||e.player_name||'Entry'}<small>{new Date((e as unknown as {recorded_at:string}).recorded_at).toLocaleDateString()}</small></th>
    <td>{e.kind.replaceAll('_',' ')}</td><td>{inr(e.amount_paise)}</td>
    <td><PayChip status={e.status}/></td>
    {canManage?<td className="tour-page-decide">{e.status==='due'?<><button className="live-secondary" disabled={busy} onClick={()=>void run(async()=>{await api('/finances/'+e.id,'PATCH',{status:'waived'})},'Marked waived.')}>Waive</button><button className="button primary" disabled={busy} onClick={()=>void run(async()=>{await api('/finances/'+e.id,'PATCH',{status:'paid'})},'Marked paid.')}>Mark paid</button></>:<button className="live-danger" disabled={busy} onClick={()=>void run(async()=>{await api('/finances/'+e.id,'DELETE')},'Removed.')}>Remove</button>}</td>:null}
   </tr>)}</tbody></table></div>}
  {canManage?<div className="tour-ws-media-add">
   <KitSelect label="Money kind" value={kind} options={[{value:'entry_fee',label:'Entry fee'},{value:'prize_payout',label:'Prize payout'},{value:'other',label:'Other'}]} onChange={v=>setKind(v as 'entry_fee'|'prize_payout'|'other')}/>
   <input aria-label="Money label" placeholder="What it is for" maxLength={160} value={label} onChange={e=>setLabel(e.target.value)}/>
   <input aria-label="Amount in rupees" inputMode="numeric" placeholder="Amount ₹" maxLength={9} value={amount} onChange={e=>setAmount(e.target.value.replace(/[^0-9]/g,''))}/>
   <button type="button" className="button primary" disabled={busy||!amount} onClick={()=>void run(async()=>{await api('/tournaments/'+tournamentId+'/finances','POST',{kind,label:label.trim(),amount_paise:Number(amount)*100,status:'due'});setLabel('');setAmount('')},'Recorded. The totals above changed.')}>Record</button>
  </div>:null}
 </section>;
}
