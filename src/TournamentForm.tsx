import {useState,type FormEvent} from 'react';
import {KitSelect,KitFormSelect} from './KitPickers';
import {KitIcon} from './KitIcon';

export type CatRow={id?:string;event_type?:'singles'|'doubles'|'team';kind:string;label:string;gender?:string|null;min_age?:number|null;max_age?:number|null;fee_paise?:number;max_entries?:number|null;entries?:number};
export type SeriesRow={id:string;name:string;sport:string;events?:number};
export type EditingTournament={id:string;name:string;sport:string;format:string;status:string;venue:string;starts_on:string|null;ends_on?:string|null;registration_opens?:string|null;registration_closes?:string|null;description?:string;series_id?:string|null;academy_id:string|null;entry_fee_paise?:number;entry_scope?:string};

type CatDraft={kind:string;label:string;gender:string;min_age:string;max_age:string;fee:string;cap:string};
type EventType='singles'|'doubles'|'team';

const blankCat=():CatDraft=>({kind:'age',label:'',gender:'any',min_age:'',max_age:'',fee:'',cap:''});
const fromRow=(c:CatRow):CatDraft=>({kind:c.kind,label:c.label,gender:c.gender||'any',min_age:c.min_age!=null?String(c.min_age):'',max_age:c.max_age!=null?String(c.max_age):'',fee:c.fee_paise?String(c.fee_paise/100):'',cap:c.max_entries!=null?String(c.max_entries):''});
const kindOptions=(team:boolean)=>[
 {value:'age',label:'Age group (Under 9 to Under 19)'},
 {value:'open',label:'Open'},
 {value:'mens',label:"Men's"},
 {value:'womens',label:"Women's"},
 {value:'corporate',label:'Corporate'},
 {value:'veterans',label:'Veterans'},
 ...(team?[{value:'team',label:'Team'}]:[]),
];

/** Tournament create/edit form: event type first, then basics, registration, categories and series. */
export function TournamentForm({editing,initialCategories,series,user,academies,sportCatalog,formats,busy,onCancel,onSubmit}:{
 editing:EditingTournament|null;
 initialCategories:CatRow[];
 series:SeriesRow[];
 user:{role:string;academy_id:string|null};
 academies:{id:string;name:string}[];
 sportCatalog:{id:string;name:string}[];
 formats:Record<string,string>;
 busy:boolean;
 onCancel:()=>void;
 onSubmit:(payload:Record<string,unknown>)=>Promise<void>;
}){
 const [eventType,setEventType]=useState<EventType>(initialCategories[0]?.event_type||'singles');
 const [cats,setCats]=useState<CatDraft[]>(initialCategories.map(fromRow));
 const [seriesSel,setSeriesSel]=useState(editing?.series_id||'');
 const [newSeries,setNewSeries]=useState(false);
 const pickType=(t:EventType)=>{setEventType(t);if(t!=='team')setCats(cs=>cs.map(c=>c.kind==='team'?{...c,kind:'open'}:c))};
 const upd=(i:number,patch:Partial<CatDraft>)=>setCats(cs=>cs.map((c,j)=>j===i?{...c,...patch}:c));
 const submit=(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();
  const v=Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string,string>;
  const categories=cats.filter(c=>c.label.trim().length>=2).map(c=>({
   event_type:eventType,
   kind:c.kind,
   label:c.label.trim(),
   gender:c.gender==='any'?null:c.gender,
   min_age:c.min_age?Number(c.min_age):null,
   max_age:c.max_age?Number(c.max_age):null,
   fee_paise:Math.max(0,Math.round(Number(c.fee||0)*100)),
   max_entries:c.cap?Number(c.cap):null,
  }));
  void onSubmit({
   name:v.name,sport:v.sport,format:v.format,status:v.status,
   venue:v.venue||'',starts_on:v.starts_on||null,ends_on:v.ends_on||null,
   registration_opens:v.registration_opens||null,registration_closes:v.registration_closes||null,
   series_id:seriesSel||null,academy_id:v.academy_id||null,
   entry_fee_paise:Math.max(0,Math.round(Number(v.entry_fee||0)*100)),
   entry_scope:v.entry_scope||'open',description:v.description||'',categories,
   ...(newSeries&&v.new_series_name?.trim()?{new_series:{name:v.new_series_name.trim(),sport:v.sport,ranking_standard:v.new_series_standard?.trim()||''}}:{}),
  });
 };
 return <form className="tf" onSubmit={submit}>
  <fieldset className="tf-section">
   <legend>Event type</legend>
   <div className="tf-et" role="radiogroup" aria-label="Event type">
    {(['singles','doubles','team'] as const).map(t=><button type="button" key={t} role="radio" aria-checked={eventType===t} className={eventType===t?'is-on':''} onClick={()=>pickType(t)}>{t==='singles'?'Singles':t==='doubles'?'Doubles':'Team'}</button>)}
   </div>
   <p className="live-muted">{eventType==='singles'?'Players enter on their own.':eventType==='doubles'?'Players register with a named partner.':'Players register as a named team.'}</p>
  </fieldset>
  <fieldset className="tf-section">
   <legend>Event basics</legend>
   <div className="tf-grid">
    <label>Tournament name<input name="name" defaultValue={editing?.name} required minLength={2} maxLength={140}/></label>
    {user.role!=='organizer'&&<><KitFormSelect label="Academy" name="academy_id" defaultValue={editing?.academy_id||user.academy_id||''} disabled={!!editing} options={[...(!user.academy_id?[{value:'',label:'Select academy'}]:[]),...academies.map(a=>({value:a.id,label:a.name}))]}/>{editing&&<input type="hidden" name="academy_id" value={editing.academy_id||''}/>}</>}
    <KitFormSelect label="Sport" name="sport" defaultValue={editing?.sport||'badminton'} options={sportCatalog.map(({id,name:label})=>({value:id,label}))}/>
    <KitFormSelect label="Format" name="format" defaultValue={editing?.format||'round_robin'} options={Object.entries(formats).map(([id,label])=>({value:id,label}))}/>
    <KitFormSelect label="Status" name="status" defaultValue={editing?.status||'draft'} options={['draft','published','completed','cancelled']}/>
    <label>Start date<input name="starts_on" type="date" defaultValue={editing?.starts_on?.slice(0,10)||''}/></label>
    <label>End date<input name="ends_on" type="date" defaultValue={editing?.ends_on?.slice(0,10)||''}/></label>
    <label>Venue<input name="venue" maxLength={200} defaultValue={editing?.venue}/></label>
   </div>
   <label className="tf-full">Description<textarea name="description" rows={3} maxLength={2000} defaultValue={editing?.description||''} placeholder="Shown on the public tournament page - rules, schedule notes, contact details."/></label>
  </fieldset>
  <fieldset className="tf-section">
   <legend>Registration</legend>
   <div className="tf-grid">
    <label>Registration opens<input name="registration_opens" type="date" defaultValue={editing?.registration_opens?.slice(0,10)||''}/></label>
    <label>Registration closes<input name="registration_closes" type="date" defaultValue={editing?.registration_closes?.slice(0,10)||''}/></label>
    <label>Entry fee (₹, 0 = free)<input name="entry_fee" type="number" min="0" step="1" defaultValue={editing?.entry_fee_paise?editing.entry_fee_paise/100:0}/></label>
    {user.role!=='organizer'&&<KitFormSelect label="Who can enter" name="entry_scope" defaultValue={editing?.entry_scope||'open'} options={[{value:'open',label:'Open tournament - anyone can enter, listed publicly'},{value:'club',label:"In-club tournament - only your academy's players"}]}/>}
   </div>
   <p className="live-muted">Leave the dates blank to keep registration open while the event is published. A category fee overrides this event fee.</p>
  </fieldset>
  <fieldset className="tf-section">
   <legend>Categories</legend>
   <p className="live-muted">Players pick a category when they register. Leave empty for one open event for everyone.</p>
   {cats.map((c,i)=><div className="tf-cat" key={i}>
    <div className="tf-cat-head"><strong>Category {i+1}</strong><button type="button" className="app-circle-button" aria-label={`Remove category ${i+1}`} onClick={()=>setCats(cs=>cs.filter((_,j)=>j!==i))}><KitIcon name="close"/></button></div>
    <div className="tf-grid">
     <label>Label<input value={c.label} onChange={e=>upd(i,{label:e.target.value})} maxLength={60} placeholder={eventType==='team'?'e.g. Corporate A':eventType==='doubles'?"e.g. Under 15 Boys' Doubles":'e.g. Under 13 Boys'}/></label>
     <KitSelect label="Type" value={c.kind} options={kindOptions(eventType==='team')} onChange={k=>upd(i,{kind:k})}/>
     <KitSelect label="Gender" value={c.gender} options={[{value:'any',label:'Any'},{value:'male',label:'Boys / Men'},{value:'female',label:'Girls / Women'},{value:'mixed',label:'Mixed'}]} onChange={g=>upd(i,{gender:g})}/>
     {c.kind==='age'&&<label>Min age<input type="number" min="0" max="120" value={c.min_age} onChange={e=>upd(i,{min_age:e.target.value})} placeholder="Any"/></label>}
     {c.kind==='age'&&<label>Max age<input type="number" min="0" max="120" value={c.max_age} onChange={e=>upd(i,{max_age:e.target.value})} placeholder="Any"/></label>}
     <label>Fee (₹, blank = event fee)<input type="number" min="0" step="1" value={c.fee} onChange={e=>upd(i,{fee:e.target.value})}/></label>
     <label>Entry cap<input type="number" min="2" max="10000" value={c.cap} onChange={e=>upd(i,{cap:e.target.value})} placeholder="No cap"/></label>
    </div>
   </div>)}
   {cats.length<12&&<button type="button" className="live-secondary tf-add" onClick={()=>setCats(cs=>[...cs,blankCat()])}>+ Add category</button>}
  </fieldset>
  <fieldset className="tf-section">
   <legend>Series (optional)</legend>
   <div className="tf-grid">
    <KitSelect label="Ranking series" value={seriesSel} options={[{value:'',label:'No series'},...series.map(s=>({value:s.id,label:s.name}))]} onChange={v=>{setSeriesSel(v);if(v)setNewSeries(false)}}/>
   </div>
   <label className="tf-check"><input type="checkbox" checked={newSeries} onChange={e=>{setNewSeries(e.target.checked);if(e.target.checked)setSeriesSel('')}}/> Create a new series for this event</label>
   {newSeries&&<div className="tf-grid tf-newseries">
    <label>Series name<input name="new_series_name" minLength={2} maxLength={140} placeholder="e.g. Accadon Summer Ranking 2027"/></label>
    <label>Ranking standard<input name="new_series_standard" maxLength={200} placeholder="e.g. Club ladder points"/></label>
   </div>}
  </fieldset>
  <p className="live-muted">Choosing a format does not generate a draw - the draw is generated from accepted entries later. Published events become visible to player and parent accounts.</p>
  <div className="live-form-actions">
   <button disabled={busy} className="button primary">{busy?'Saving…':'Save tournament'}</button>
   <button type="button" className="live-secondary" disabled={busy} onClick={onCancel}>Cancel</button>
  </div>
 </form>;
}
