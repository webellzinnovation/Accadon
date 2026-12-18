import {useState,type FormEvent} from 'react';
import {sportEnabled} from './config/sports';
import {KitSelect,KitFormSelect} from './KitPickers';
import {KitIcon} from './KitIcon';
import {DateFormField} from './AppDateInput';

export type PrizeRow={id?:string;position:string;kind:string;amount_paise?:number|null;image?:string|null;note?:string};
export type CatRow={id?:string;event_type?:'singles'|'doubles'|'team';kind:string;label:string;gender?:string|null;min_age?:number|null;max_age?:number|null;fee_paise?:number;max_entries?:number|null;format?:string|null;best_of?:number|null;entries?:number;prizes?:PrizeRow[]};
export type SeriesRow={id:string;name:string;sport:string;events?:number};
export type EditingTournament={id:string;name:string;sport:string;format:string;status:string;venue:string;starts_on:string|null;ends_on?:string|null;registration_opens?:string|null;registration_closes?:string|null;description?:string;series_id?:string|null;academy_id:string|null;entry_fee_paise?:number;entry_scope?:string};

type PrizeDraft={position:string;kind:string;amount:string;image:string|null;imageErr:string;note:string};
type CatDraft={kind:string;gender:string;min_age:string;max_age:string;fee:string;cap:string;format:string;best:string;prizes:PrizeDraft[]};
type EventType='singles'|'doubles'|'team';

const blankPrize=():PrizeDraft=>({position:'winner',kind:'cup',amount:'',image:null,imageErr:'',note:''});
const blankCat=():CatDraft=>({kind:'age',gender:'any',min_age:'',max_age:'',fee:'',cap:'',format:'',best:'',prizes:[]});
const fromRow=(c:CatRow):CatDraft=>({kind:c.kind,gender:c.gender||'any',min_age:c.min_age!=null?String(c.min_age):'',max_age:c.max_age!=null?String(c.max_age):'',fee:c.fee_paise?String(c.fee_paise/100):'',cap:c.max_entries!=null?String(c.max_entries):'',format:c.format||'',best:c.best_of!=null?String(c.best_of):'',prizes:(c.prizes||[]).map(p=>({position:p.position,kind:p.kind,amount:p.amount_paise?String(p.amount_paise/100):'',image:p.image||null,imageErr:'',note:p.note||''}))});
const AGE_BANDS=[9,11,13,15,17,19];
const kindOptions=(team:boolean)=>[
 ...AGE_BANDS.map(n=>({value:'age:'+n,label:'Under '+n})),
 {value:'age',label:'Custom age band'},
 {value:'open',label:'Open'},
 {value:'mens',label:"Men's"},
 {value:'womens',label:"Women's"},
 {value:'corporate',label:'Corporate'},
 {value:'veterans',label:'Veterans'},
 ...(team?[{value:'team',label:'Team'}]:[]),
];
const catLabel=(c:CatDraft,eventType:EventType)=>{
 let base='Open';
 if(c.kind==='age'){const band=c.max_age&&AGE_BANDS.includes(Number(c.max_age)+1)?'Under '+(Number(c.max_age)+1):c.max_age?'Under '+(Number(c.max_age)+1):c.min_age?c.min_age+' and above':'Age group';base=band}
 else base={open:'Open',mens:"Men's",womens:"Women's",corporate:'Corporate',veterans:'Veterans',team:'Team'}[c.kind]||'Open';
 const genderWord=c.kind==='mens'||c.kind==='womens'||c.gender==='any'?'':c.gender==='male'?(c.kind==='age'?'Boys':'Men'):c.gender==='female'?(c.kind==='age'?'Girls':'Women'):'Mixed';
 const suffix=c.kind==='team'?'':eventType==='doubles'?'Doubles':eventType==='team'?'Team':'';
 return [base,genderWord,suffix].filter(Boolean).join(' ')};
const PRIZE_POSITIONS=[['winner','Winner'],['runner_up','Runner-up'],['semi_finalist','Semi-finalist'],['quarter_finalist','Quarter-finalist'],['participation','Participation'],['other','Other']] as const;
const PRIZE_KINDS=[['cup','Cup / trophy'],['medal','Medal'],['cash','Cash'],['other','Other']] as const;
const prizePayload=(p:PrizeDraft)=>({position:p.position,kind:p.kind,amount_paise:p.kind==='cash'&&p.amount?Math.max(1,Math.round(Number(p.amount)*100)):null,image:p.image,note:p.note.trim()});
const BEST_OF=[1,3,5,7,9];
const CAT_FORMATS=[['round_robin','Round robin'],['single_elimination','Single elimination'],['groups_elimination','Groups + elimination'],['double_elimination','Double elimination'],['swiss','Swiss'],['league_playoffs','League + playoffs']] as const;
function PrizesEditor({prizes,onChange,label}:{prizes:PrizeDraft[];onChange:(ps:PrizeDraft[])=>void;label:string}){
 const upd=(i:number,patch:Partial<PrizeDraft>)=>onChange(prizes.map((p,j)=>j===i?{...p,...patch}:p));
 return <div className="tf-prizes"><span className="tf-prizes-label">{label}</span>
  {prizes.map((p,i)=><div className="tf-prize" key={i}>
   <div className="tf-grid">
    <KitSelect label="For" value={p.position} options={PRIZE_POSITIONS.map(([value,l])=>({value,label:l}))} onChange={v=>upd(i,{position:v})}/>
    <KitSelect label="Prize type" value={p.kind} options={PRIZE_KINDS.map(([value,l])=>({value,label:l}))} onChange={v=>upd(i,{kind:v})}/>
    {p.kind==='cash'&&<label>Amount (₹)<input type="number" min="1" step="1" value={p.amount} onChange={e=>upd(i,{amount:e.target.value})} placeholder="e.g. 5000"/></label>}
    {p.kind==='other'&&<label>Description<input maxLength={200} value={p.note} onChange={e=>upd(i,{note:e.target.value})} placeholder="e.g. Kit bag + strings"/></label>}
    {(p.kind==='cup'||p.kind==='medal')&&<div className="tf-prize-image"><span>{p.kind==='cup'?'Cup image':'Medal image'} (optional)</span><div className="tf-prize-image-row">{p.image?<img src={p.image} alt={`${p.position} ${p.kind} preview`}/>:null}<label className="live-secondary tf-prize-upload">{p.image?'Replace image':'Choose image'}<input type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label={`Upload ${p.kind} image`} onChange={e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>400*1024){upd(i,{image:null,imageErr:'Image must be under 400 KB.'});e.target.value='';return}const r=new FileReader();r.onload=()=>upd(i,{image:String(r.result),imageErr:''});r.readAsDataURL(f)}}/></label></div>{p.imageErr&&<small className="live-error">{p.imageErr}</small>}</div>}
    <div className="tf-prize-remove"><button type="button" className="app-circle-button" aria-label={`Remove prize ${i+1}`} onClick={()=>onChange(prizes.filter((_,j)=>j!==i))}><KitIcon name="close"/></button></div>
   </div>
  </div>)}
  {prizes.length<8&&<button type="button" className="live-secondary tf-add" onClick={()=>onChange([...prizes,blankPrize()])}>+ Add prize</button>}
 </div>}
const catTypeValue=(c:CatDraft)=>c.kind==='age'?(c.max_age&&AGE_BANDS.includes(Number(c.max_age)+1)?'age:'+(Number(c.max_age)+1):'age'):c.kind;

/** Tournament create/edit form: event type first, then basics, registration, categories and series. */
export function TournamentForm({editing,initialCategories,initialPrizes,series,user,academies,sportCatalog,formats,busy,onCancel,onSubmit}:{
 editing:EditingTournament|null;
 initialCategories:CatRow[];
 initialPrizes?:PrizeRow[];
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
 const [prizes,setPrizes]=useState<PrizeDraft[]>((initialPrizes||[]).map(p=>({position:p.position,kind:p.kind,amount:p.amount_paise?String(p.amount_paise/100):'',image:p.image||null,imageErr:'',note:p.note||''})));
 const [seriesSel,setSeriesSel]=useState(editing?.series_id||'');
 const [newSeries,setNewSeries]=useState(false);
 const pickType=(t:EventType)=>{setEventType(t);if(t!=='team')setCats(cs=>cs.map(c=>c.kind==='team'?{...c,kind:'open'}:c))};
 const upd=(i:number,patch:Partial<CatDraft>)=>setCats(cs=>cs.map((c,j)=>j===i?{...c,...patch}:c));
 const submit=(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();
  const v=Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string,string>;
  const categories=cats.filter(c=>catLabel(c,eventType).length>=2).map(c=>({
   event_type:eventType,
   kind:c.kind,
   label:catLabel(c,eventType),
   gender:c.gender==='any'?null:c.gender,
   min_age:c.min_age?Number(c.min_age):null,
   max_age:c.max_age?Number(c.max_age):null,
   fee_paise:Math.max(0,Math.round(Number(c.fee||0)*100)),
   max_entries:c.cap?Number(c.cap):null,
   format:c.format||null,
   /* the match length is the organiser's call per category; empty stays null */
   best_of:c.best?Number(c.best):null,
   prizes:c.prizes.map(prizePayload),
  }));
  void onSubmit({
   name:v.name,sport:v.sport,format:v.format,status:v.status,
   venue:v.venue||'',reporting_time:v.reporting_time||null,rules:v.rules||'',starts_on:v.starts_on||null,ends_on:v.ends_on||null,
   registration_opens:v.registration_opens||null,registration_closes:v.registration_closes||null,
   series_id:seriesSel||null,/* a disabled control is not submitted, so an edited tournament keeps its own
      academy from the record rather than sending null */
   academy_id:editing?.academy_id||v.academy_id||user.academy_id||null,
   entry_fee_paise:Math.max(0,Math.round(Number(v.entry_fee||0)*100)),
   entry_scope:v.entry_scope||'open',description:v.description||'',categories,prizes:prizes.map(prizePayload),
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
    <KitFormSelect label="Sport" name="sport" defaultValue={editing?.sport||'table_tennis'} options={sportCatalog.filter(({id})=>sportEnabled(id)).map(({id,name:label})=>({value:id,label}))}/>
    <KitFormSelect label="Format" name="format" defaultValue={editing?.format||'round_robin'} options={Object.entries(formats).map(([id,label])=>({value:id,label}))}/>
    <KitFormSelect label="Status" name="status" defaultValue={editing?.status||'draft'} options={['draft','published','completed','cancelled']}/>
    <DateFormField label="Start date" name="starts_on" defaultValue={editing?.starts_on?.slice(0,10)||''}/>
    <DateFormField label="End date" name="ends_on" defaultValue={editing?.ends_on?.slice(0,10)||''}/>
    <label>Venue<input name="venue" maxLength={200} defaultValue={editing?.venue}/></label>
   <label>Reporting time<input name="reporting_time" type="time" defaultValue={(editing as unknown as {reporting_time?:string|null})?.reporting_time?.slice(0,5)||''}/></label>
   </div>
   <label className="tf-full">Rules<textarea name="rules" rows={4} maxLength={4000} defaultValue={(editing as unknown as {rules?:string})?.rules||''} placeholder="Scoring, dress code, ball, no-shows."/></label>
   <label className="tf-full">Description<textarea name="description" rows={3} maxLength={2000} defaultValue={editing?.description||''} placeholder="Shown on the public tournament page - rules, schedule notes, contact details."/></label>
  </fieldset>
  <fieldset className="tf-section">
   <legend>Registration</legend>
   <div className="tf-grid">
    <DateFormField label="Registration opens" name="registration_opens" defaultValue={editing?.registration_opens?.slice(0,10)||''}/>
    <DateFormField label="Registration closes" name="registration_closes" defaultValue={editing?.registration_closes?.slice(0,10)||''}/>
    <label>Entry fee (₹, 0 = free)<input name="entry_fee" type="number" min="0" step="1" defaultValue={editing?.entry_fee_paise?editing.entry_fee_paise/100:0}/></label>
    {user.role!=='organizer'&&<KitFormSelect label="Who can enter" name="entry_scope" defaultValue={editing?.entry_scope||'open'} options={[{value:'open',label:'Open tournament - anyone can enter'},{value:'club',label:'In-club tournament - academy players only'}]}/>}
   </div>
   <p className="live-muted">Leave the dates blank to keep registration open while the event is published. A category fee overrides this event fee.</p>
  </fieldset>
  <fieldset className="tf-section">
   <legend>Categories</legend>
   <p className="live-muted">Players pick a category when they register. Leave empty for one open event for everyone.</p>
   {cats.map((c,i)=><div className="tf-cat" key={i}>
    <div className="tf-cat-head"><strong>Category {i+1}</strong><button type="button" className="app-circle-button" aria-label={`Remove category ${i+1}`} onClick={()=>setCats(cs=>cs.filter((_,j)=>j!==i))}><KitIcon name="close"/></button></div>
    <div className="tf-grid">
     <div className="tf-label-preview"><span>Category name</span><b>{catLabel(c,eventType)}</b></div>
     <KitSelect label="Type" value={catTypeValue(c)} options={kindOptions(eventType==='team')} onChange={v=>{
      if(v.startsWith('age:')){const n=Number(v.slice(4));upd(i,{kind:'age',min_age:'',max_age:String(n-1)})}
      else if(v==='age')upd(i,{kind:'age'})
      else upd(i,{kind:v,min_age:'',max_age:''})
     }}/>
     <KitSelect label="Gender" value={c.gender} options={[{value:'any',label:'Any'},{value:'male',label:'Boys / Men'},{value:'female',label:'Girls / Women'},{value:'mixed',label:'Mixed'}]} onChange={g=>upd(i,{gender:g})}/>
     {c.kind==='age'&&catTypeValue(c)==='age'&&<label>Min age<input type="number" min="0" max="120" value={c.min_age} onChange={e=>upd(i,{min_age:e.target.value})} placeholder="Any"/></label>}
     {c.kind==='age'&&catTypeValue(c)==='age'&&<label>Max age<input type="number" min="0" max="120" value={c.max_age} onChange={e=>upd(i,{max_age:e.target.value})} placeholder="Any"/></label>}
     <label>Fee (₹, blank = event fee)<input type="number" min="0" step="1" value={c.fee} onChange={e=>upd(i,{fee:e.target.value})}/></label>
     <label>Entry cap<input type="number" min="2" max="10000" value={c.cap} onChange={e=>upd(i,{cap:e.target.value})} placeholder="No cap"/></label>
     <KitSelect label="Format" value={c.format} options={[{value:'',label:'Same as event'},...CAT_FORMATS.map(([value,l])=>({value,label:l}))]} onChange={v=>upd(i,{format:v})}/>
     <KitSelect label="Match length" value={c.best} options={[{value:'',label:'Not set'},...BEST_OF.map(n=>({value:String(n),label:'Best of '+n}))]} onChange={v=>upd(i,{best:v})}/>
    </div>
    <PrizesEditor prizes={c.prizes} onChange={ps=>upd(i,{prizes:ps})} label="Prizes for this category (optional)"/>
   </div>)}
   {cats.length<12&&<button type="button" className="live-secondary tf-add" onClick={()=>setCats(cs=>[...cs,blankCat()])}>+ Add category</button>}
  </fieldset>
  <fieldset className="tf-section">
   <legend>Prizes (optional)</legend>
   <p className="live-muted">Event-wide prizes. Category prizes are set on each category above.</p>
   <PrizesEditor prizes={prizes} onChange={setPrizes} label="Event prizes"/>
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
