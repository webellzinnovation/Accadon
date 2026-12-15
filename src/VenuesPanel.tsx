import {useEffect,useState} from 'react';
import {KitSelect} from './KitPickers';
import {api} from './LiveWorkspace';

/* Venues and courts as records. A venue belongs to this tournament; each court
   inside it is the table or court a fixture is played on. The table count on the
   event starts from the academy's own count and can be overridden here. */

type Court={id:string;name:string;kind:'table'|'court'|'pitch'|'ground'};
type Venue={id:string;name:string;address:string;courts:Court[]};
type Payload={venues:Venue[];table_count:number;academy_table_count:number;inherited:boolean};

const KINDS:('table'|'court'|'pitch'|'ground')[]=['table','court','pitch','ground'];

export function VenuesPanel({tournamentId,canManage,onCourts}:{tournamentId:string;canManage:boolean;onCourts:(names:string[])=>void}){
 const [data,setData]=useState<Payload|null>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [venueName,setVenueName]=useState(''),[venueAddress,setVenueAddress]=useState('');
 const [courtDraft,setCourtDraft]=useState<Record<string,string>>({});
 const [kindDraft,setKindDraft]=useState<Record<string,string>>({});
 const [tables,setTables]=useState('');

 async function load(){
  const d=await api('/tournaments/'+tournamentId+'/venues') as Payload;
  setData(d);setTables(String(d.table_count||d.academy_table_count||0));
  onCourts(d.venues.flatMap(v=>v.courts.map(c=>c.name)));
 }
 async function run(fn:()=>Promise<void>,ok?:string){
  setBusy(true);setError('');
  try{await fn();await load();if(ok)setError(ok)}catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 useEffect(()=>{void load().catch(e=>setError((e as Error).message))},[tournamentId]);

 if(!data)return <div className="tour-ws-venues"><p className="live-muted">{error||'Reading venues…'}</p></div>;
 const total=data.venues.reduce((n,v)=>n+v.courts.length,0);
 return <div className="tour-ws-venues">
  <div className="tour-page-card-head"><h2>Venues and courts</h2><span className="tour-page-counts">{data.venues.length} venues · {total} courts · {data.table_count||data.academy_table_count} tables</span></div>
  {error?<p className="live-notice" role="status">{error}</p>:null}
  <div className="tour-ws-tables">
   <label htmlFor="tour-tables">Tables for this event</label>
   <input id="tour-tables" type="number" min={0} max={200} value={tables} onChange={e=>setTables(e.target.value)} disabled={!canManage}/>
   {canManage?<button type="button" className="live-secondary" disabled={busy} onClick={()=>void run(async()=>{await api('/tournaments/'+tournamentId+'/tables','PATCH',{table_count:Number(tables)||0})},'Table count saved.')}>Save</button>:null}
   <small className="live-muted">{data.inherited?`Inherited from the academy (${data.academy_table_count}). Save to set this event apart.`:'Used by the schedule when it proposes a table for each fixture.'}</small>
  </div>
  {!data.venues.length?<p className="live-muted">No venues yet. Add the hall or ground this event runs in, then add its tables or courts.</p>:
   data.venues.map(v=><div key={v.id} className="tour-ws-venue">
    <div className="tour-ws-venue-head"><b>{v.name}</b>{v.address?<span>{v.address}</span>:null}
     {canManage?<button type="button" className="live-danger" disabled={busy} onClick={()=>void run(async()=>{await api('/venues/'+v.id,'DELETE')},'Venue removed.')}>Remove</button>:null}
    </div>
    <div className="tour-ws-courts">
     {v.courts.length?v.courts.map(c=><span key={c.id} className="ui-chip">{c.name}{canManage?<button type="button" aria-label={'Remove '+c.name} className="tour-ws-court-x" disabled={busy} onClick={()=>void run(async()=>{await api('/courts/'+c.id,'DELETE')},'Court removed.')}>×</button>:null}</span>):<small className="live-muted">No courts yet.</small>}
    </div>
    {canManage?<div className="tour-ws-court-add">
     <input aria-label={'New court in '+v.name} placeholder="Table 1" maxLength={60} value={courtDraft[v.id]||''} onChange={e=>setCourtDraft({...courtDraft,[v.id]:e.target.value})}/>
     <KitSelect hideLabel label={'Kind of court in '+v.name} value={kindDraft[v.id]||'table'} options={KINDS.map(k=>({value:k,label:k}))} onChange={k=>setKindDraft({...kindDraft,[v.id]:k})}/>
     <button type="button" className="live-secondary" disabled={busy||!(courtDraft[v.id]||'').trim()} onClick={()=>void run(async()=>{await api('/venues/'+v.id+'/courts','POST',{name:(courtDraft[v.id]||'').trim(),kind:kindDraft[v.id]||'table'});setCourtDraft({...courtDraft,[v.id]:''})},'Court added.')}>Add court</button>
    </div>:null}
   </div>)}
  {canManage?<div className="tour-ws-venue-add">
   <input aria-label="Venue name" placeholder="Hall A" maxLength={120} value={venueName} onChange={e=>setVenueName(e.target.value)}/>
   <input aria-label="Venue address" placeholder="Address (optional)" maxLength={300} value={venueAddress} onChange={e=>setVenueAddress(e.target.value)}/>
   <button type="button" className="button primary" disabled={busy||!venueName.trim()} onClick={()=>void run(async()=>{await api('/tournaments/'+tournamentId+'/venues','POST',{name:venueName.trim(),address:venueAddress.trim()});setVenueName('');setVenueAddress('')},'Venue added.')}>Add venue</button>
  </div>:null}
 </div>;
}
