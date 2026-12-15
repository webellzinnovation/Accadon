import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';
import {AppDialog} from './AppDialog';
import {KitIcon} from './KitIcon';
import {KitSelect,KitFormSelect} from './KitPickers';
import {DateFormField} from './AppDateInput';
import {Avatar} from './ProfileAvatar';
import {Flash,celebrate} from './KitFeedback';

/* Three academy-owner pages built to EliteSpin's structure, section for section,
   in Accadon's kit: Players (list), Assessments (skills), Subscriptions. */

const SPORT_LABEL:Record<string,string>={table_tennis:'Table tennis',badminton:'Badminton',football:'Football',cricket:'Cricket',pickleball:'Pickleball'};
const sportLabel=(id:string|null|undefined)=>id?(SPORT_LABEL[id]||id.replace(/_/g,' ')):'Not set';

type Player={id:string;name:string;code:string;gender:string|null;phone:string;email:string;dob:string|null;age:number|null;category:string;level:string;rating:number|null;sport:string;package_name:string|null;monthly_sessions:number|null;weekly_sessions:number|null;sessions_used:number;sessions_left:number|null;renewal_date:string|null;paid:boolean;paused:boolean;joined:string|null;days:string[];timing:string|null;parent_name:string|null;assess_logs:number;guardians:number;entries:number;last_assessed:string|null};
/* A date that cannot be computed never prints as Invalid Date: it returns null and
   the caller states plainly that the date is not set. */
const dateOf=(d:string|null|undefined):string|null=>{
 if(!d)return null;
 const iso=String(d).slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return null;
 const dt=new Date(iso+'T00:00:00');
 return Number.isNaN(dt.getTime())?null:dt.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'});
};
const dateOr=(d:string|null|undefined,fallback:string)=>dateOf(d)||fallback;
const rupees=(p:number)=>'₹'+Math.round(p/100).toLocaleString('en-IN');

function PageHead({title,sub,actions}:{title:string;sub:string;actions?:React.ReactNode}){
 return <header className="ap-head"><div><h1>{title}</h1><p>{sub}</p></div>{actions&&<div className="ap-actions">{actions}</div>}</header>;
}

/* ---------------- Players ---------------- */
/* Structure follows EliteSpin's Players screen section for section; the skin is
   Accadon's kit. The tile and list switch is the academy admin's only. */
type Viewer={role:string;can_switch:boolean};
type Detail={player:{id:string;name:string;dob:string|null;gender:string|null;phone:string;email:string;code:string|null;sport:string;joined:string|null;paused:boolean;package_name:string|null;monthly_sessions:number|null;fee_paise:number|null;start_date:string|null;renewal_date:string|null;paid:boolean};
 attendance:{marked:number;present:number};
 assessments:{date:string|null;rating:number|null;focus:string;strengths:string;coach:string|null}[];
 parents:{display_name:string;email:string;relationship:string}[]};
const WEEKDAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const DAY_CHIPS=['Any',...WEEKDAYS];

function PlayerTile({p,onOpen}:{p:Player;onOpen:(p:Player)=>void}){
 const used=p.sessions_used??0,total=p.monthly_sessions??0;
 const done=p.sessions_left!==null&&p.sessions_left!==undefined?total-p.sessions_left:used;
 const pct=total?Math.max(0,Math.min(100,Math.round((done/total)*100))):0;
 const meta=[p.code,p.category,p.level,p.assess_logs?(p.assess_logs===1?'1 assessment log':p.assess_logs+' assessment logs'):'No assessments yet'].join(' · ');
 const rhythm=[p.days.length?p.days.join(', '):'No training days set',p.timing].filter(Boolean).join(' · ');
 return <li className={'ap-tile'+(p.paused?' is-paused':'')}>
  <button type="button" className="ap-tile-open" aria-label={'Open '+p.name} onClick={()=>onOpen(p)}>
  <div className="ap-tile-top">
   <Avatar name={p.name} gender={p.gender} size={34}/>
   <b className="ap-tile-name" title={p.name}>{p.name}</b>
  </div>
  <div className="ap-tile-body">
  <p className="ap-tile-meta" title={meta}>{meta}</p>
  <div className="ap-tile-pack">
   <b title={p.package_name||''}>{p.package_name?p.package_name+(total?' ('+total+' sessions)':''):'No package yet'}</b>
   <span>{p.sessions_left!==null?p.sessions_left+' left':'Not tracked'}</span>
  </div>
  <div className={'ap-progress'+(total?'':' is-empty')} role="img" aria-label={total?used+' of '+total+' sessions used':'No session allowance set'}><span style={{width:total?pct+'%':'100%'}}/></div>
  <p className="ap-tile-line" title={rhythm}><KitIcon name="calendar"/><span>{rhythm}</span></p>
  </div>
  </button>
 </li>;
}

export function PlayersPage(){
 type Data={players:Player[];counts:{players:number;parents:number};packages:string[];categories:string[];package_options?:{id:string;name:string;monthly_sessions:number}[];viewer?:Viewer};
 const [d,setD]=useState<Data|null>(null);
 const [error,setError]=useState(''),[view,setView]=useState<'tiles'|'list'>('tiles');
 const [q,setQ]=useState(''),[category,setCategory]=useState(''),[level,setLevel]=useState(''),[pkg,setPkg]=useState(''),[day,setDay]=useState('Any');
 const [filtersOpen,setFiltersOpen]=useState(false);
 const [busy,setBusy]=useState(''),[readAt,setReadAt]=useState(''),[fresh,setFresh]=useState(false),[flash,setFlash]=useState(''),[sheet,setSheet]=useState<Player|null>(null),[adding,setAdding]=useState(false),[formError,setFormError]=useState(''),[detail,setDetail]=useState<Detail|null>(null);
 const load=async()=>{try{const r=await api('/academy/players') as Data;setD(r);setReadAt(new Date().toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}));setFresh(true);setTimeout(()=>setFresh(false),900)}catch(e){setError((e as Error).message)}};
 useEffect(()=>{void load()},[]);
 useEffect(()=>{if(!sheet){setDetail(null);return}void (async()=>{try{setDetail(await api('/academy/players/'+sheet.id) as Detail)}catch(e){setFormError((e as Error).message)}})()},[sheet]);
 if(error)return <p className="live-error" role="alert">{error}</p>;
 if(!d)return <div className="ap" aria-busy="true"><p className="live-muted" role="status">Reading the players…</p><div className="ap-tiles">{[0,1,2].map(i=><div key={i} className="ap-skeleton" aria-hidden="true"/>)}</div></div>;
 const canSwitch=d.viewer?.can_switch!==false;
 const needle=q.trim().toLowerCase();
 const rows=d.players.filter(p=>{
  if(category&&p.category!==category)return false;
  if(level&&p.level!==level)return false;
  if(pkg&&p.package_name!==pkg)return false;
  if(day!=='Any'&&!p.days.includes(day))return false;
  if(!needle)return true;
  return [p.name,p.code,p.category,p.level,p.phone,p.email,p.parent_name||'',dateOf(p.dob)||'',p.package_name||''].join(' ').toLowerCase().includes(needle);
 });
 const toggle=async(p:Player)=>{setBusy(p.id);setError('');try{await api('/academy/players/'+p.id+(p.paused?'/resume':'/pause'),'POST',{});await load();setFlash(p.name+(p.paused?' resumed':' paused'))}catch(e){setError((e as Error).message)}finally{setBusy('')}};
 const activeFilters=[category,level,pkg].filter(Boolean).length+(day!=='Any'?1:0);
 const exportCsv=()=>{
  const cell=(v:string|number|null|undefined)=>'"'+String(v??'').replace(/"/g,'""')+'"';
  const head=['Code','Name','Category','Level','Date of birth','Phone','Email','Package','Sessions used','Sessions left','Renewal','Payment','Paused'];
  const body=rows.map(p=>[p.code,p.name,p.category,p.level,dateOr(p.dob,''),p.phone||'',p.email||'',p.package_name||'',p.sessions_used??'',p.sessions_left??'',dateOr(p.renewal_date,''),p.paid?'Paid':'Unpaid',p.paused?'Yes':'No']);
  const csv=[head,...body].map(r=>r.map(cell).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='players-'+new Date().toISOString().slice(0,10)+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  setFlash('Exported '+rows.length+' players to CSV');
 };
 const unpaid=d.players.filter(p=>!p.paid).length,never=d.players.filter(p=>!p.last_assessed).length,paused=d.players.filter(p=>p.paused).length;
 return <div className="ap">
  <PageHead title="Players" sub={new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
   actions={<>
    {canSwitch&&<div className="ap-toggle ap-toggle-view" role="group" aria-label="Tile or list view">
     <button type="button" aria-pressed={view==='tiles'} onClick={()=>setView('tiles')}><KitIcon name="grid"/>Tiles</button>
     <button type="button" aria-pressed={view==='list'} onClick={()=>setView('list')}><KitIcon name="list"/>List</button>
    </div>}
    <button type="button" className="live-secondary ap-export-head" onClick={exportCsv}>Export CSV</button>
    <button type="button" className="button primary" onClick={()=>setAdding(true)}>+ Add new player</button>
   </>}/>
  <div className="ap-sync">
   <div><b>Live database</b><small>Last read {readAt||'just now'} · {d.counts.players} players · {d.counts.parents} parents linked · every row scoped to your academy</small></div>
   <div className="ap-sync-actions"><button type="button" className={'ap-mini'+(fresh?' is-fresh':'')} onClick={()=>void load()}>Refresh now</button></div>
  </div>
  {flash&&<Flash message={flash} onDone={()=>setFlash('')}/>}
  <div className={'ap-panel'+(filtersOpen?' is-filters-open':'')}>
  <div className="ap-search"><span className="ap-search-icon"><KitIcon name="search"/></span>
   <input type="search" value={q} onChange={e=>setQ(e.target.value)} aria-label="Search players" placeholder="Search players, parents, phone…"/>
   {q&&<button type="button" className="ap-search-clear" aria-label="Clear search" onClick={()=>setQ('')}><KitIcon name="close"/></button>}
  </div>
  <button type="button" className="ap-filters-toggle" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(v=>!v)}>
   <span>Filters{activeFilters?' · '+activeFilters+' on':''}</span><span className="ap-filters-caret" aria-hidden="true"/>
  </button>
  <div className="ap-filters">
   <KitSelect label="Category (date of birth)" value={category} options={[{value:'',label:'All categories'},...d.categories.map(c=>({value:c,label:c}))]} onChange={setCategory}/>
   <KitSelect label="Player skill" value={level} options={[{value:'',label:'All skills'},...['Advanced','Intermediate','Beginner','Not assessed'].map(l=>({value:l,label:l}))]} onChange={setLevel}/>
   <KitSelect label="Package type" value={pkg} options={[{value:'',label:'All packages'},...d.packages.map(p=>({value:p,label:p}))]} onChange={setPkg}/>
   <span className="ap-count">{rows.length} of {d.players.length} shown</span>
  </div>
  <div className="ap-drawer-actions"><button type="button" className="live-secondary" onClick={exportCsv}>Export CSV</button><button type="button" className="live-secondary" onClick={()=>{setQ('');setCategory('');setLevel('');setPkg('');setDay('Any')}}>Clear filters</button></div>
  <div className="ap-days" role="group" aria-label="Coming day">
   <span className="ap-days-label">Coming day</span>
   {DAY_CHIPS.map(c=><button key={c} type="button" aria-pressed={day===c} onClick={()=>setDay(c)}>{c}</button>)}
  </div>
  </div>
  {!rows.length?<div className="ap-empty"><h3>No players match this search</h3><p>Clear the search or a filter, or add a player to start their sessions, package and assessments.</p><button type="button" className="live-secondary" onClick={()=>{setQ('');setCategory('');setLevel('');setPkg('');setDay('Any')}}>Clear all</button></div>:
   view==='tiles'?
   <ul className="ap-tiles">{rows.map(p=><PlayerTile key={p.id} p={p} onOpen={setSheet}/>)}</ul>
   :
   <div className="ap-list">
    <div className="ap-list-head" aria-hidden="true"><span>Player</span><span>Category</span><span>Level</span><span>DOB</span><span>Contact</span><span>Package</span><span>Renewal</span><span>Payment</span><span>Actions</span></div>
    <ul>{rows.map(p=><li key={p.id} className={'ap-list-row'+(p.paused?' is-paused':'')}>
     <div className="ap-cell ap-cell-player"><Avatar name={p.name} gender={p.gender} size={28}/><div><b>{p.name}</b><small>{p.code}</small></div></div>
     <div className="ap-cell"><small>Category</small><b>{p.category}</b></div>
     <div className="ap-cell ap-cell-level"><small>Level</small><b title={p.level}>{p.level}</b></div>
     <div className="ap-cell"><small>Date of birth</small><b>{dateOr(p.dob,'Not set')}</b><small className="ap-muted">{p.age!==null?'Age '+p.age:''}</small></div>
     <div className="ap-cell ap-cell-contact"><small>Contact</small><b className="ap-nowrap" title={p.phone||''}>{p.phone||'No phone'}</b><small className="ap-nowrap ap-muted" title={p.email||''}>{p.email||'No email'}</small></div>
     <div className="ap-cell"><small>Package</small><b className="ap-nowrap" title={p.package_name||''}>{p.package_name||'No package'}</b><small className="ap-muted">{p.monthly_sessions?p.sessions_used+' of '+p.monthly_sessions+' used'+(p.sessions_left!==null?' · '+p.sessions_left+' left':''):'Sessions not tracked'}</small></div>
     <div className="ap-cell"><small>Renewal</small><b title={dateOr(p.renewal_date,'Not set')}>{dateOr(p.renewal_date,'Not set')}</b></div>
     <div className="ap-cell"><small>Payment</small><span className={p.paid?'ap-paid':'ap-unpaid'}>{p.paid?'Paid':'Unpaid'}</span></div>
     <div className="ap-cell ap-cell-actions"><button type="button" className="ap-icon-btn" aria-label={'View info and history for '+p.name} title="View info & history" onClick={()=>setSheet(p)}><KitIcon name="clock"/></button><button type="button" className="ap-icon-btn" aria-label={'Edit '+p.name} title="Edit" onClick={()=>setSheet(p)}><KitIcon name="edit"/></button></div>
     <div className="ap-row-phone">
      <div className="ap-row-phone-top"><Avatar name={p.name} gender={p.gender} size={26}/><b>{p.name}</b><small>{p.code}</small>
       <div className="ap-row-phone-actions"><button type="button" className="ap-icon-btn" aria-label={'View info and history for '+p.name} title="View info & history" onClick={()=>setSheet(p)}><KitIcon name="clock"/></button><button type="button" className="ap-icon-btn" aria-label={'Edit '+p.name} title="Edit" onClick={()=>setSheet(p)}><KitIcon name="edit"/></button></div>
      </div>
      <p className="ap-row-phone-line">{p.package_name?p.package_name+(p.monthly_sessions?' · '+p.sessions_used+' of '+p.monthly_sessions+' used'+(p.sessions_left!==null?' · '+p.sessions_left+' left':''):''):'No package yet · sessions not tracked'}</p>
      <p className="ap-row-phone-line">{p.days.length?p.days.join(', '):'No training days set'}{p.timing?' · '+p.timing:''}</p>
     </div>
    </li>)}</ul>
   </div>}
  {adding&&<AppDialog title="Add a player" onClose={()=>setAdding(false)}>
   <form className="tf" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);setFormError('');void (async()=>{try{
     const made=await api('/academy/players','POST',{name:String(f.get('name')||'').trim(),date_of_birth:String(f.get('date_of_birth')||'')||null,phone:String(f.get('phone')||''),email:String(f.get('email')||''),sport:String(f.get('sport')||'table_tennis'),gender:String(f.get('gender')||'')||null,package_id:String(f.get('package_id')||'')||null}) as {code:string};
     setAdding(false);await load();setFlash((made?.code?made.code+' added':'Player added'));celebrate('player_added')}catch(err){setFormError((err as Error).message)}})()}}>
    <label>Full name<input name="name" required maxLength={100} placeholder="Player name"/></label>
    <DateFormField label="Date of birth" name="date_of_birth"/>
    <label>Phone<input name="phone" maxLength={30} placeholder="+91"/></label>
    <label>Email<input name="email" type="email" maxLength={200} placeholder="name@example.com"/></label>
    <KitFormSelect label="Sport" name="sport" defaultValue="table_tennis" options={[{value:'table_tennis',label:'Table tennis'},{value:'badminton',label:'Badminton'},{value:'football',label:'Football'},{value:'cricket',label:'Cricket'}]}/>
    <KitFormSelect label="Gender (sets Mens or Womens for an adult)" name="gender" defaultValue="" options={[{value:'',label:'Not recorded'},{value:'male',label:'Male'},{value:'female',label:'Female'}]}/>
    <KitFormSelect label="First package" name="package_id" defaultValue="" options={[{value:'',label:'No package yet'},...(d.package_options||[]).map(pk=>({value:pk.id,label:pk.name+' ('+pk.monthly_sessions+' sessions)'}))]}/>
    {formError&&<p className="live-error" role="alert">{formError}</p>}
    <div className="live-form-actions"><button className="button primary">Add player</button><button type="button" className="live-secondary" onClick={()=>setAdding(false)}>Cancel</button></div>
   </form>
  </AppDialog>}
  {sheet&&<AppDialog title={sheet.name} onClose={()=>setSheet(null)}>
   <div className="ap-sheet">
    <div className="ap-sheet-head">
     <Avatar name={sheet.name} gender={sheet.gender} size={64}/>
     <div>
      <b>{sheet.name}</b>
      <small>{sheet.code} · {sheet.category} · {sheet.level}{sheet.paused?' · Paused':''}</small>
      <small>{sheet.parent_name?'Parent: '+sheet.parent_name:'No parent linked yet'}</small>
     </div>
     <button type="button" className="button primary" disabled={busy===sheet.id} onClick={()=>void toggle(sheet).then(()=>setSheet(null))}>{busy===sheet.id?'Working…':sheet.paused?'Resume player':'Pause player'}</button>
    </div>
    {!detail?<p className="live-muted" role="status">Reading the record…</p>:<>
     <section className="ap-group">
      <h4 className="ap-group-label">Profile</h4>
      <dl className="ap-sheet-facts">
       <div><dt>Date of birth</dt><dd>{dateOr(detail.player.dob,'Not set')}{sheet.age!==null?' · Age '+sheet.age:''}</dd></div>
       <div><dt>Joined</dt><dd>{dateOr(detail.player.joined,'Not recorded')}</dd></div>
       <div><dt>Sport</dt><dd>{sportLabel(detail.player.sport)}</dd></div>
      </dl>
     </section>
     <section className="ap-group">
      <h4 className="ap-group-label">Contact</h4>
      <dl className="ap-sheet-facts">
       <div><dt>Phone</dt><dd>{detail.player.phone||'Not on record'}</dd></div>
       <div><dt>Email</dt><dd>{detail.player.email||'Not on record'}</dd></div>
       <div><dt>Parents</dt><dd>{detail.parents.length?detail.parents.map(g=>g.display_name).join(', '):'Not linked yet'}</dd></div>
      </dl>
     </section>
     <section className="ap-group">
      <h4 className="ap-group-label">Package</h4>
      <dl className="ap-sheet-facts">
       <div><dt>Package</dt><dd>{detail.player.package_name||'No package'}</dd></div>
       <div><dt>Cycle</dt><dd>{dateOr(detail.player.start_date,'Not set')} to {dateOr(detail.player.renewal_date,'not set')}</dd></div>
       <div><dt>Payment</dt><dd>{detail.player.paid?'Paid':'Unpaid'}{detail.player.fee_paise!==null?' · '+rupees(detail.player.fee_paise):''}</dd></div>
       <div><dt>Attendance</dt><dd>{detail.attendance.present} of {detail.attendance.marked} sessions attended</dd></div>
      </dl>
     </section>
     <div className="ap-sheet-block">
      <h3>Assessment history <span>{detail.assessments.length?detail.assessments.length+' on record':'none yet'}</span></h3>
      {detail.assessments.length?<ul className="ap-sheet-logs">{detail.assessments.map((l,i)=><li key={i}><b>{l.rating!==null?l.rating+'/5':'—'}</b><small>{dateOr(l.date,'Date not set')}{l.coach?' · '+l.coach:''}</small><span>{l.focus||l.strengths||'No focus recorded'}</span></li>)}</ul>
       :<p className="ap-sheet-note">No assessment yet. The first one sets the starting point.</p>}
     </div>
    </>}
   </div>
  </AppDialog>}
  <footer className="ap-foot"><span>{d.counts.players} players · {d.counts.parents} parents linked · {paused} paused</span><span>{unpaid} unpaid · {never} never assessed</span><button type="button" className="button primary" onClick={()=>setAdding(true)}>+ Add new player</button></footer>
 </div>;
}

/* ---------------- Assessments ---------------- */
export function AssessmentsPage(){
 type Row={id:string;name:string;gender:string|null;rating:number|null;level:string;logs:number;last_assessed:string|null;next_focus:string;last_coach:string|null;unlocked:boolean};
 const [d,setD]=useState<{rows:Row[];totals:{logs:number;assessed:number;never:number;this_week:number}}|null>(null);
 const [error,setError]=useState(''),[only,setOnly]=useState<'all'|'week'|'never'>('all'),[levels,setLevels]=useState(false),[assessFor,setAssessFor]=useState<Row|null>(null);
 const load=async()=>{try{setD(await api('/academy/assessments') as typeof d)}catch(e){setError((e as Error).message)}};
 useEffect(()=>{void load()},[]);
 if(error)return <p className="live-error" role="alert">{error}</p>;
 if(!d)return <p className="live-muted" role="status">Reading assessments…</p>;
 const rows=d.rows.filter(r=>only==='all'?true:only==='week'?!!r.last_assessed&&(Date.now()-new Date(r.last_assessed).getTime())<7*86400000:r.rating===null);
 return <div className="ap">
  <PageHead title="Assessments" sub="Skills, levels and what each player works on next"
   actions={<><button type="button" className="button primary" onClick={()=>setAssessFor(rows[0]||null)}>Daily assess</button><button type="button" className="live-secondary" onClick={()=>setOnly(only==='week'?'all':'week')}>{only==='week'?'All players':'Player history · this week'}</button><button type="button" className="live-secondary" onClick={()=>setOnly(only==='never'?'all':'never')}>{only==='never'?'All players':'Weekly reviews · never assessed'}</button><button type="button" className="live-secondary" onClick={()=>setLevels(true)}>Customize level skills</button></>}/>
  <section className="ap-figures">
   <article><small>Assessment logs</small><strong>{d.totals.logs}</strong><span>Every rating recorded, newest first on the player page</span></article>
   <article><small>Players assessed</small><strong>{d.totals.assessed}</strong><span>Of {d.rows.length} active players</span></article>
   <article><small>Never assessed</small><strong>{d.totals.never}</strong><span>Add a first assessment from Daily assess</span></article>
   <article><small>This week</small><strong>{d.totals.this_week}</strong><span>Ratings recorded in the last 7 days</span></article>
  </section>
  {!rows.length?<div className="ap-empty"><h3>No assessment recorded yet</h3><p>Use Daily assess to record a rating, strengths and the next focus for a player.</p></div>:
   <ul className="ap-rows">{rows.map(r=><li key={r.id}>
    <Avatar name={r.name} gender={r.gender} size={28}/>
    <div className="ap-identity"><b>{r.name}</b><small>{r.level}{r.rating?' · '+r.rating+'/5':''}</small></div>
    <div className="ap-contact"><small>{r.last_assessed?'Last assessed '+dateOr(r.last_assessed,''):'No assessment recorded yet'}</small><small className="ap-muted">{r.last_coach?'Coach '+r.last_coach:''}</small></div>
    <div className="ap-package"><small>{r.logs} log{r.logs===1?'':'s'}</small><small className="ap-muted">{r.next_focus||'No focus recorded'}</small></div>
    <div className="ap-renewal"><span className={r.unlocked?'ap-paid':'ap-neutral'}>{r.unlocked?'Open for weekly reviews':'Reviews open at Intermediate'}</span></div>
    <div className="ap-row-actions"><button type="button" className="live-secondary" onClick={()=>setAssessFor(r)}>Assess</button><button type="button" className="live-secondary">History</button></div>
   </li>)}</ul>}
  <footer className="ap-foot"><span>{d.totals.logs} logs · {d.totals.assessed} of {d.rows.length} players assessed</span><span>{d.totals.this_week} recorded in the last 7 days</span><button type="button" className="button primary" onClick={()=>setAssessFor(rows[0]||null)}>Daily assess</button></footer>
  {assessFor&&<AppDialog title={'Assess '+assessFor.name} onClose={()=>setAssessFor(null)}>
   <form className="tf" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const before=assessFor,rating=Number(f.get('rating'));void (async()=>{try{await api('/assessments','POST',{profile_id:before.id,rating,strengths:String(f.get('strengths')||''),focus:String(f.get('focus')||'')});setAssessFor(null);await load();if(before.logs===0)celebrate('first_assessment');else if(before.rating!==null&&before.rating<3&&rating>=3)celebrate('level_up')}catch(err){setError((err as Error).message)}})()}}>
    <label>Rating (1-5)<select name="rating" defaultValue={String(assessFor.rating||3)}>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n} · {n>=4?'Advanced':n>=3?'Intermediate':'Beginner'}</option>)}</select></label>
    <label>Strengths<textarea name="strengths" rows={2} maxLength={400}/></label>
    <label>Next focus<textarea name="focus" rows={2} maxLength={400}/></label>
    <div className="live-form-actions"><button className="button primary">Save assessment</button><button type="button" className="live-secondary" onClick={()=>setAssessFor(null)}>Cancel</button></div>
   </form></AppDialog>}
  {levels&&<AppDialog title="Level skills" onClose={()=>setLevels(false)}>
   <ul className="ap-levels"><li><b>1-2 · Beginner</b><span>Basic grip, stance and rally control. Locked for weekly reviews.</span></li><li><b>3 · Intermediate</b><span>Consistent rally, serve variation. Unlocks weekly reviews.</span></li><li><b>4-5 · Advanced</b><span>Match tactics, spin control and match play under pressure.</span></li></ul>
  </AppDialog>}
 </div>;
}

/* ---------------- Subscriptions ---------------- */
export function SubscriptionsPage(){
 type Row={id:string;name:string;package_name:string|null;monthly_sessions:number|null;sessions_left:number|null;start_date:string|null;renewal_date:string|null;days_to_renewal:number|null;fee_paise:number|null;paid:boolean};
 type Pack={id:string;name:string;day_type:string;weekly_sessions:number;monthly_sessions:number;price_paise:number|null;subscribers:number};
 const [d,setD]=useState<{rows:Row[];packages:Pack[];totals:{active:number;none_left:number;due:number;unpaid:number;cycle_value:number}}|null>(null);
 const [error,setError]=useState(''),[tab,setTab]=useState<'subs'|'packs'>('subs'),[filter,setFilter]=useState<'all'|'unpaid'|'due'|'none'>('all');
 useEffect(()=>{void (async()=>{try{setD(await api('/academy/subscriptions') as typeof d)}catch(e){setError((e as Error).message)}})()},[]);
 if(error)return <p className="live-error" role="alert">{error}</p>;
 if(!d)return <p className="live-muted" role="status">Reading subscriptions…</p>;
 const rows=d.rows.filter(r=>filter==='all'?true:filter==='unpaid'?!r.paid:filter==='due'?r.days_to_renewal!==null&&r.days_to_renewal<=7:r.sessions_left===0);
 return <div className="ap">
  <PageHead title="Subscriptions" sub="Every player's package, cycle and payment state"/>
  <div className="ap-tabs" role="tablist">
   <button type="button" role="tab" aria-selected={tab==='subs'} onClick={()=>setTab('subs')}>Player subscriptions <b>{d.totals.active}</b></button>
   <button type="button" role="tab" aria-selected={tab==='packs'} onClick={()=>setTab('packs')}>Packages <b>{d.packages.length}</b></button>
  </div>
  <section className="ap-figures">
   <article><small>Active</small><strong>{d.totals.active}</strong><span>Players on a package now</span></article>
   <article><small>No sessions left</small><strong>{d.totals.none_left}</strong><span>Renew or extend their package</span></article>
   <article><small>Due within 7 days</small><strong>{d.totals.due}</strong><span>Renewal date is close</span></article>
   <article><small>Unpaid</small><strong>{d.totals.unpaid}</strong><span>Marked pending on their package</span></article>
   <article><small>Cycle value</small><strong>{rupees(d.totals.cycle_value)}</strong><span>Sum of active package fees</span></article>
  </section>
  {tab==='subs'?<>
   <div className="ap-tabs ap-tabs-small" role="group" aria-label="Filter">
    {([['all','All'],['unpaid','Unpaid'],['due','Due'],['none','No sessions left']] as const).map(([id,label])=><button key={id} type="button" aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}
   </div>
   {!rows.length?<div className="ap-empty"><h3>Nothing in this filter</h3><p>Choose All to see every subscription, or set a package on a player from Players.</p></div>:
    <div className="ap-table"><table><thead><tr><th>Player</th><th>Package</th><th>Cycle</th><th>Sessions left</th><th>Value</th><th>Paid</th></tr></thead>
     <tbody>{rows.map(r=><tr key={r.id}><td>{r.name}</td><td>{r.package_name||'No package'}</td><td>{dateOr(r.start_date,'Cycle start not set')} → {dateOr(r.renewal_date,'renewal not set')}</td><td>{r.sessions_left===null?'—':r.sessions_left+' of '+r.monthly_sessions}</td><td>{r.fee_paise===null?'—':rupees(r.fee_paise)}</td><td><span className={r.paid?'ap-paid':'ap-unpaid'}>{r.paid?'Paid':'Unpaid'}</span></td></tr>)}</tbody></table></div>}
  </>:<>
   {!d.packages.length?<div className="ap-empty"><h3>No packages yet</h3><p>Create a package in Settings → Venues and packages, then assign it to a player.</p></div>:
    <ul className="ap-packs">{d.packages.map(p=><li key={p.id}><b>{p.name}</b><small>{p.day_type} · {p.weekly_sessions} a week · {p.monthly_sessions} a month</small><strong>{p.price_paise===null?'Price not set':rupees(p.price_paise)}</strong><span className="ap-count">{p.subscribers} subscribed</span></li>)}</ul>}
  </>}
 <footer className="ap-foot"><span>{d.totals.active} on a package · {d.totals.none_left} with no sessions left</span><span>{d.totals.unpaid} unpaid · cycle value {rupees(d.totals.cycle_value)}</span></footer> </div>;
}
