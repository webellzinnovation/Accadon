import {useEffect,useState} from 'react';
import {sportDefinitions,sportEnabled} from './config/sports';
import {plural} from './plural';
import {api} from './LiveWorkspace';
import {AppDialog} from './AppDialog';
import {KitIcon} from './KitIcon';
import {KitSelect,KitFormSelect} from './KitPickers';
import {DateFormField} from './AppDateInput';
import {Avatar} from './ProfileAvatar';
import {Flash,celebrate} from './KitFeedback';
import {wantsCreate} from './CreateActions';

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

function PageHead({title,sub,actions}:{title:React.ReactNode;sub:string;actions?:React.ReactNode}){
 return <header className="ap-head"><div><h1>{title}</h1><p>{sub}</p></div>{actions&&<div className="ap-actions">{actions}</div>}</header>;
}

/* ---------------- Players ---------------- */
/* Structure follows EliteSpin's Players screen section for section; the skin is
   Accadon's kit. The tile and list switch is the academy admin's only. */
type Viewer={role:string;can_switch:boolean};
type Detail={player:{id:string;name:string;dob:string|null;gender:string|null;phone:string;email:string;code:string|null;sport:string;joined:string|null;paused:boolean;package_name:string|null;monthly_sessions:number|null;fee_paise:number|null;start_date:string|null;renewal_date:string|null;paid:boolean};
 attendance:{marked:number;present:number};
 assessments:{date:string|null;rating:number|null;focus:string;strengths:string;coach:string|null}[];
 parents:{display_name:string;email:string;relationship:string}[];
 tournaments?:{id:string;name:string;status:string;tournament_status:string;starts_on:string|null;matches:{result:string}[];outcome:{kind:string;complete:boolean;champion?:boolean;rank?:number|null;of?:number;won?:number;played?:number}|null}[]};
const WEEKDAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const DAY_CHIPS=['Any',...WEEKDAYS];

/* The tile and the list are two views of the same player, so the session state
   is computed once here and printed by both. They used to disagree: a player
   with sessions left but no package read "4 left" in the tile and nothing at
   all in the list, and a player with an allowance but no sessions_left read
   "Not tracked" in the tile and "3 of 8 used" in the list. */
function sessionState(p:Player){
 if(p.sessions_left===null||p.sessions_left===undefined)
  return p.monthly_sessions?`${p.sessions_used??0} of ${p.monthly_sessions} used`:'Not tracked';
 return `${p.sessions_left} left`;
}
function PlayerTile({p,onOpen}:{p:Player;onOpen:(p:Player)=>void}){
 const used=p.sessions_used??0,total=p.monthly_sessions??0;
 const done=p.sessions_left!==null&&p.sessions_left!==undefined?total-p.sessions_left:used;
 const pct=total?Math.max(0,Math.min(100,Math.round((done/total)*100))):0;
 /* build the line from the parts that exist: an empty field leaves no separator behind */
 const meta=[p.code,p.category,p.level,p.assess_logs?(p.assess_logs===1?'1 assessment log':p.assess_logs+' assessment logs'):'No assessments yet'].filter(v=>v!==null&&v!==undefined&&String(v).trim()!==''&&!/^[—–\-·.\s]+$/.test(String(v))).join(' · ');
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
   <span>{sessionState(p)}</span>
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
 useEffect(()=>{void load();if(wantsCreate())setAdding(true)},[]);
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
 const unpaid=d.players.filter(p=>!p.paid).length,never=d.players.filter(p=>!p.last_assessed).length,paused=d.players.filter(p=>p.paused).length;
 return <div className="ap">
  <PageHead title="Players" sub={new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
   actions={<>
    {canSwitch&&<div className="ap-toggle ap-toggle-view" role="group" aria-label="Tile or list view">
     <button type="button" aria-pressed={view==='tiles'} onClick={()=>setView('tiles')}><KitIcon name="grid"/>Tiles</button>
     <button type="button" aria-pressed={view==='list'} onClick={()=>setView('list')}><KitIcon name="list"/>List</button>
    </div>}
    <button type="button" className="button primary" onClick={()=>setAdding(true)}>+ Add new player</button>
   </>}/>
  <div className="ap-sync">
   <div><b>Live database</b><small>Last read {readAt||'just now'} · {plural(d.counts.players,'player')} · {d.counts.parents} parents linked · every row scoped to your academy</small></div>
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
  <div className="ap-drawer-actions"><button type="button" className="live-secondary" onClick={()=>{setQ('');setCategory('');setLevel('');setPkg('');setDay('Any')}}>Clear filters</button></div>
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
    <ul>{rows.map(p=><li key={p.id} className={'ap-list-row'+(p.paused?' is-paused':'')}>
     <Avatar name={p.name} gender={p.gender} size={28}/>
     <div className="ap-row-main">
      <p className="ap-row-name"><b>{p.name}</b><small>{p.code}</small></p>
      <p className="ap-row-sub">{p.package_name||'No package yet'}<span className="ap-row-sub-x">{' · '+sessionState(p)}</span></p>
      <p className="ap-row-sub">{p.days.length?p.days.join(', '):'No training days set'}{p.timing?<span className="ap-row-sub-t">{' · '+p.timing}</span>:''}</p>
     </div>
     <button type="button" className="ap-icon-btn" aria-label={'View info and history for '+p.name} title="View info & history" onClick={()=>setSheet(p)}><KitIcon name="clock"/></button>
    </li>)}</ul>
   </div>}
  {adding&&<AppDialog title="Add a player" onClose={()=>setAdding(false)}>
   <form className="tf" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);setFormError('');void (async()=>{try{
     const made=await api('/academy/players','POST',{name:String(f.get('name')||'').trim(),date_of_birth:String(f.get('date_of_birth')||'')||null,phone:String(f.get('phone')||''),email:String(f.get('email')||''),sport:String(f.get('sport')||'table_tennis'),gender:String(f.get('gender')||'')||null,state:String(f.get('state')||'').trim(),package_id:String(f.get('package_id')||'')||null}) as {code:string};
     setAdding(false);await load();setFlash((made?.code?made.code+' added':'Player added'));celebrate('player_added')}catch(err){setFormError((err as Error).message)}})()}}>
    <label>Full name<input name="name" required maxLength={100} placeholder="Player name"/></label>
    <DateFormField label="Date of birth" name="date_of_birth"/>
    <label>Phone<input name="phone" maxLength={30} placeholder="+91"/></label>
    <label>Email<input name="email" type="email" maxLength={200} placeholder="name@example.com"/></label>
    <label>State<input name="state" maxLength={60} placeholder="Karnataka"/></label>
    <KitFormSelect label="Sport" name="sport" defaultValue="table_tennis" options={sportDefinitions.filter(d=>sportEnabled(d.id)).map(d=>({value:d.id,label:d.name}))}/>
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
      <small>{[sheet.code,sheet.category,sheet.level,sheet.paused?'Paused':''].filter(Boolean).join(' · ')}</small>
      <small>{sheet.parent_name?'Parent: '+sheet.parent_name:'No parent linked yet'}</small>
     </div>
     <button type="button" className="button primary" disabled={busy===sheet.id} onClick={()=>void toggle(sheet).then(()=>setSheet(null))}>{busy===sheet.id?'Working…':sheet.paused?'Resume player':'Pause player'}</button>
    </div>
    {!detail?<p className="live-muted" role="status">Reading the record…</p>:<>
     <section className="ap-group">
      <h4 className="ap-group-label">Profile</h4>
      <dl className="ap-sheet-facts">
       <div><dt>Date of birth</dt><dd>{[dateOr(detail.player.dob,'Not set'),sheet.age!==null?'Age '+sheet.age:''].filter(Boolean).join(' · ')}</dd></div>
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
     <div className="ap-sheet-block">
      <h3>Tournament history <span>{detail.tournaments?.length?detail.tournaments.length+' entered':'none yet'}</span></h3>
      {detail.tournaments?.length?<ul className="ap-sheet-logs">{detail.tournaments.map(t=>{const won=t.matches.filter(m=>m.result==='won').length;const played=t.matches.filter(m=>m.result==='won'||m.result==='lost').length;const outcome=t.outcome?.champion?'Champion':t.outcome?.kind==='round_robin'&&t.outcome.rank?`Finished ${t.outcome.rank} of ${t.outcome.of}`:played?`${won} of ${played} matches won`:t.status;return <li key={t.id}><b>{outcome}</b><small>{dateOr(t.starts_on,'Date not set')} · {t.tournament_status}</small><span>{t.name}</span></li>})}</ul>
       :<p className="ap-sheet-note">No tournament entries yet. Entries, matches and results appear here for the coach to follow.</p>}
     </div>
    </>}
   </div>
  </AppDialog>}
  <footer className="ap-foot"><span>{plural(d.counts.players,'player')} · {d.counts.parents} parents linked · {paused} paused</span><span>{unpaid} unpaid · {never} never assessed</span><button type="button" className="button primary" onClick={()=>setAdding(true)}>+ Add new player</button></footer>
 </div>;
}

/* ---------------- Assessments ---------------- */
export function AssessmentsPage(){
 type Row={id:string;name:string;gender:string|null;rating:number|null;level:string;logs:number;last_assessed:string|null;next_focus:string;last_coach:string|null;unlocked:boolean};
 const [d,setD]=useState<{rows:Row[];totals:{logs:number;assessed:number;never:number;this_week:number};viewer?:{role?:string}}|null>(null);
 const [error,setError]=useState(''),[only,setOnly]=useState<'all'|'week'|'never'>('all'),[levels,setLevels]=useState(false),[assessFor,setAssessFor]=useState<Row|null>(null);
 const [asked,setAsked]=useState(false);
 const load=async()=>{try{setD(await api('/academy/assessments') as typeof d)}catch(e){setError((e as Error).message)}};
 useEffect(()=>{void load()},[]);
 useEffect(()=>{if(!d||asked)return;setAsked(true);if(wantsCreate())setAssessFor(d.rows[0]||null)},[d,asked]);
 if(error)return <p className="live-error" role="alert">{error}</p>;
 if(!d)return <p className="live-muted" role="status">Reading assessments…</p>;
 const rows=d.rows.filter(r=>only==='all'?true:only==='week'?!!r.last_assessed&&(Date.now()-new Date(r.last_assessed).getTime())<7*86400000:r.rating===null);
 return <div className="ap">
  <PageHead title={<>Assessment <em className="ap-em">log</em></>} sub="Skills, levels and what each player works on next"
   actions={<><button type="button" className="button primary" onClick={()=>setAssessFor(rows[0]||null)}>Daily assess</button><button type="button" className="live-secondary" onClick={()=>setOnly(only==='week'?'all':'week')}>{only==='week'?'All players':'Player history · this week'}</button><button type="button" className="live-secondary" onClick={()=>setOnly(only==='never'?'all':'never')}>{only==='never'?'All players':'Weekly reviews · never assessed'}</button><button type="button" className="live-secondary" onClick={()=>setLevels(true)}>Customize level skills</button></>}/>
  <section className="ap-figures">
   <article><small>Assessment logs</small><strong>{d.totals.logs}</strong><span>Every rating recorded</span></article>
   <article><small>Players assessed</small><strong>{d.totals.assessed}</strong><span>Of {d.rows.length} active players</span></article>
   <article><small>Never assessed</small><strong>{d.totals.never}</strong><span>No first rating yet</span></article>
   <article><small>This week</small><strong>{d.totals.this_week}</strong><span>In the last 7 days</span></article>
  </section>
  {!rows.length?<div className="ap-empty"><h3>No assessment recorded yet</h3><p>Use Daily assess to record a rating, strengths and the next focus for a player.</p></div>:
   <div className="ap-list">
    <ul>{rows.map(r=><li key={r.id} className="ap-list-row">
     <Avatar name={r.name} gender={r.gender} size={28}/>
     <div className="ap-row-main">
      <p className="ap-row-name"><b>{r.name}</b></p>
      <p className="ap-row-sub"><span>{r.level}{r.rating?' · '+r.rating+'/5':''}</span><span>{r.last_assessed?' · assessed '+dateOr(r.last_assessed,''):' · no rating yet'}</span><span className="ap-row-seg-coach">{r.last_coach?' · coach '+r.last_coach:''}</span></p>
      <p className="ap-row-sub">{r.logs} log{r.logs===1?'':'s'} · {r.next_focus||'No focus recorded'}</p>
      <span className={'ap-row-state-inline '+(r.unlocked?'ap-paid':'ap-neutral')}>{r.unlocked?'Reviews open':'Reviews at Intermediate'}</span>
     </div>
     <span className={'ap-row-state '+(r.unlocked?'ap-paid':'ap-neutral')}>{r.unlocked?'Reviews open':'Reviews at Intermediate'}</span>
     {['coach','assistant_coach'].includes(d?.viewer?.role??'')&&<button type="button" className="ap-icon-btn" aria-label={'Assess '+r.name} title="Record an assessment" onClick={()=>setAssessFor(r)}><KitIcon name="edit"/></button>}
    </li>)}</ul>
   </div>}
  <footer className="ap-foot"><span>{plural(d.totals.logs,'log')} · {d.totals.assessed} of {plural(d.rows.length,'player')} assessed</span><span>{d.totals.this_week} recorded in the last 7 days</span><button type="button" className="button primary" onClick={()=>setAssessFor(rows[0]||null)}>Daily assess</button></footer>
  {assessFor&&<AppDialog title={'Assess '+assessFor.name} onClose={()=>setAssessFor(null)}>
   <form className="tf" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const before=assessFor,rating=Number(f.get('rating'));void (async()=>{try{await api('/assessments','POST',{profile_id:before.id,rating,assessed_on:new Date().toISOString().slice(0,10),strengths:String(f.get('strengths')||''),focus:String(f.get('focus')||'')});setAssessFor(null);await load();if(before.logs===0)celebrate('first_assessment');else if(before.rating!==null&&before.rating<3&&rating>=3)celebrate('level_up')}catch(err){setError((err as Error).message)}})()}}>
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
/* One honest short line per cycle: never a negative count, never an arrow range. */
const cycleLine=(r:{renewal_date:string|null;days_to_renewal:number|null;sessions_left:number|null;monthly_sessions:number|null;package_name:string|null})=>{
 if(!r.package_name)return 'Add a package to start their cycle';
 const d=r.days_to_renewal;
 const when=d===null?'Renewal date not set':d<0?Math.abs(d)+' days overdue':d===0?'Renews today':d+' days to renewal';
 const left=r.sessions_left===null?'sessions not tracked':r.sessions_left+' of '+(r.monthly_sessions??0)+' sessions left';
 return when+' · '+left;
};
export function SubscriptionsPage(){
 type Row={id:string;name:string;package_name:string|null;monthly_sessions:number|null;sessions_left:number|null;start_date:string|null;renewal_date:string|null;days_to_renewal:number|null;fee_paise:number|null;paid:boolean};
 type Pack={id:string;name:string;day_type:string;weekly_sessions:number;monthly_sessions:number;price_paise:number|null;subscribers:number};
 const [d,setD]=useState<{rows:Row[];packages:Pack[];totals:{active:number;none_left:number;due:number;unpaid:number;cycle_value:number}}|null>(null);
 const [error,setError]=useState(''),[tab,setTab]=useState<'subs'|'packs'>('subs'),[filter,setFilter]=useState<'all'|'unpaid'|'due'|'none'>('all'),[newPlan,setNewPlan]=useState(false),[savingPlan,setSavingPlan]=useState(false);
 const load=async()=>{try{setD(await api('/academy/subscriptions') as typeof d)}catch(e){setError((e as Error).message)}};
 useEffect(()=>{void (async()=>{await load();if(wantsCreate()){setNewPlan(true);setTab('packs')}})()},[]);
 if(error)return <p className="live-error" role="alert">{error}</p>;
 if(!d)return <p className="live-muted" role="status">Reading subscriptions…</p>;
 const rows=d.rows.filter(r=>filter==='all'?true:filter==='unpaid'?!r.paid:filter==='due'?r.days_to_renewal!==null&&r.days_to_renewal<=7:r.sessions_left===0);
 return <div className="ap">
  <PageHead title={<>Subscription <em className="ap-em">cycles</em></>} sub="Every player's package, cycle and payment state"/>
  <div className="ap-tabs" role="tablist">
   <button type="button" role="tab" aria-selected={tab==='subs'} onClick={()=>setTab('subs')}>Player subscriptions <b>{d.totals.active}</b></button>
   <button type="button" role="tab" aria-selected={tab==='packs'} onClick={()=>setTab('packs')}>Packages <b>{d.packages.length}</b></button>
  </div>
  <section className="ap-figures">
   <article><small>Active</small><strong>{d.totals.active}</strong><span>Players on a package now</span></article>
   <article><small>No sessions left</small><strong>{d.totals.none_left}</strong><span>Renew or extend</span></article>
   <article><small>Due within 7 days</small><strong>{d.totals.due}</strong><span>Renewal date is close</span></article>
   <article><small>Unpaid</small><strong>{d.totals.unpaid}</strong><span>Pending payment</span></article>
   <article><small>Cycle value</small><strong>{rupees(d.totals.cycle_value)}</strong><span>Active fees</span></article>
  </section>
  {tab==='packs'&&<div className="ap-tabs ap-tabs-small"><button type="button" className="button primary" onClick={()=>setNewPlan(true)}>+ New plan</button></div>}
  {tab==='subs'?<>
   <div className="ap-tabs ap-tabs-small" role="group" aria-label="Filter">
    {([['all','All'],['unpaid','Unpaid'],['due','Due'],['none','No sessions left']] as const).map(([id,label])=><button key={id} type="button" aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}
   </div>
   {!rows.length?<div className="ap-empty"><h3>Nothing in this filter</h3><p>Choose All to see every subscription, or set a package on a player from Players.</p></div>:
    <div className="ap-list">
     <ul>{rows.map(r=><li key={r.id} className="ap-list-row">
      <Avatar name={r.name} size={28}/>
      <div className="ap-row-main">
       <p className="ap-row-name"><b>{r.name}</b></p>
       <p className="ap-row-sub">{r.package_name||'No package'}</p>
       <p className="ap-row-sub">{cycleLine(r)}</p>
      </div>
      {r.package_name?<div className="ap-row-end"><b>{r.fee_paise===null?'No fee set':rupees(r.fee_paise)}</b><span className={r.paid?'ap-paid':'ap-unpaid'}>{r.paid?'Paid':'Unpaid'}</span></div>
       :<div className="ap-row-end"><span className="ap-neutral">No package</span></div>}
     </li>)}</ul>
    </div>}
  </>:<>
   {!d.packages.length?<div className="ap-empty"><h3>No packages yet</h3><p>Create a package in Settings / Venues and packages, then assign it to a player.</p></div>:
    <div className="ap-list">
     <ul>{d.packages.map(p=><li key={p.id} className="ap-list-row">
      <div className="ap-row-main">
       <p className="ap-row-name"><b>{p.name}</b><small>{p.day_type}</small></p>
       <p className="ap-row-sub">{p.weekly_sessions} a week · {p.monthly_sessions} a month · {p.subscribers} subscribed</p>
      </div>
      <div className="ap-row-end"><b>{p.price_paise===null?'Price not set':rupees(p.price_paise)}</b><span className="ap-count">per month</span></div>
     </li>)}</ul>
    </div>}
  </>}
 {newPlan&&<AppDialog title="New plan" onClose={()=>setNewPlan(false)}>
   <form className="tf" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);setSavingPlan(true);void (async()=>{try{
    const rupeesIn=Number(f.get('price')||0);
    await api('/packages','POST',{name:String(f.get('name')||'').trim(),day_type:String(f.get('day_type')||'all'),weekly_sessions:Number(f.get('weekly_sessions')||1),monthly_sessions:Number(f.get('monthly_sessions')||1),preferred_slot:String(f.get('preferred_slot')||'mixed'),price_paise:rupeesIn>0?Math.round(rupeesIn*100):null,description:String(f.get('description')||'')});
    setNewPlan(false);setTab('packs');await load()}catch(err){setError((err as Error).message)}finally{setSavingPlan(false)}})()}}>
    <label>Plan name<input name="name" required minLength={2} maxLength={120} placeholder="Elite monthly"/></label>
    <KitFormSelect label="Which days" name="day_type" defaultValue="all" options={[{value:'weekdays',label:'Weekdays'},{value:'weekend',label:'Weekend'},{value:'all',label:'All week'}]}/>
    <label>Sessions a week<input name="weekly_sessions" type="number" min={1} max={14} defaultValue={3} required/></label>
    <label>Sessions a month<input name="monthly_sessions" type="number" min={1} max={62} defaultValue={12} required/></label>
    <KitFormSelect label="Preferred slot" name="preferred_slot" defaultValue="mixed" options={[{value:'morning',label:'Morning'},{value:'evening',label:'Evening'},{value:'mixed',label:'Mixed'}]}/>
    <label>Monthly fee (₹)<input name="price" type="number" min={0} step="1" placeholder="5500"/></label>
    <label>Note<textarea name="description" rows={2} maxLength={500}/></label>
    <div className="live-form-actions"><button className="button primary" disabled={savingPlan}>{savingPlan?'Saving…':'Create plan'}</button><button type="button" className="live-secondary" onClick={()=>setNewPlan(false)}>Cancel</button></div>
   </form>
  </AppDialog>}
 <footer className="ap-foot"><span>{d.totals.active} on a package · {d.totals.none_left} with no sessions left</span><span>{d.totals.unpaid} unpaid · cycle value {rupees(d.totals.cycle_value)}</span></footer> </div>;
}

/* ---------------- My account ---------------- */
/* The academy admin's own page: who they are signed in as, the academy behind the
   workspace, and the plan the academy runs on. Every field is read from the API;
   the one editable thing is the display name, and it saves to the database. */
type Me={user:{display_name:string;email:string;role:string};academy:{name:string;city:string|null;published:boolean;onboarding_step:string|null}|null};
type Plan={subscription:{plan_name:string;monthly_price_inr:number|null;status:string;started_at:string|null}|null;used_tournaments:number;used_students:number};
const ROLE_LABEL:Record<string,string>={academy_admin:'Academy admin',coach:'Coach',assistant_coach:'Assistant coach',player:'Player',family:'Parent',superadmin:'Platform admin',organizer:'Organiser'};

export function MyAccountPage({onSignOut}:{onSignOut:()=>void}){
 const [me,setMe]=useState<Me|null>(null),[plan,setPlan]=useState<Plan|null>(null);
 const [error,setError]=useState(''),[flash,setFlash]=useState(''),[saving,setSaving]=useState(false);
 useEffect(()=>{void (async()=>{try{
  const m=await api('/me') as Me;setMe(m);
  try{setPlan(await api('/partner/subscription') as Plan)}catch{setPlan(null)}
 }catch(e){setError((e as Error).message)}})()},[]);
 if(error)return <p className="live-error" role="alert">{error}</p>;
 if(!me)return <p className="live-muted" role="status">Reading your account…</p>;
 const ac=me.academy;
 return <div className="ap">
  <PageHead title={<>My <em className="ap-em">account</em></>} sub="Your sign-in, the academy behind this workspace, and the plan it runs on"/>
  {flash&&<p className="ap-flash" role="status">{flash}</p>}
  <div className="ap-acct">
   <div className="ap-acct-side">
   <article className="ap-acct-card">
    <header><h2>Profile</h2><span className="ap-count">Signed in</span></header>
    <div className="ap-acct-who"><Avatar name={me.user.display_name} size={64}/><div><b>{me.user.display_name}</b><small>{ROLE_LABEL[me.user.role]||me.user.role}</small></div></div>
    <dl className="ap-acct-facts">
     <div><dt>Email</dt><dd>{me.user.email}</dd></div>
     <div><dt>Sign-in</dt><dd>Google account</dd></div>
    </dl>
    <form className="ap-acct-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const name=String(f.get('display_name')||'').trim();if(name.length<2){setFlash('');setError('A display name needs at least two characters.');return}setSaving(true);void (async()=>{try{await api('/me','PATCH',{display_name:name});setMe({...me,user:{...me.user,display_name:name}});setError('');setFlash('Name saved.')}catch(err){setError((err as Error).message)}finally{setSaving(false)}})()}}>
     <label>Display name<input name="display_name" defaultValue={me.user.display_name} maxLength={100} required/></label>
     <button className="button primary" disabled={saving}>{saving?'Saving…':'Save name'}</button>
    </form>
   </article>
    <article className="ap-acct-card">
     <header><h2>Academy</h2><span className={ac?.published?'ap-paid':'ap-neutral'}>{ac?(ac.published?'Live':'Not published'):'None'}</span></header>
     <dl className="ap-acct-facts">
      <div><dt>Name</dt><dd>{ac?.name||'Not set'}</dd></div>
      <div><dt>City</dt><dd>{ac?.city||'Not set'}</dd></div>
      <div><dt>Setup</dt><dd>{ac?.onboarding_step?ac.onboarding_step.replace(/_/g,' '):'Complete'}</dd></div>
     </dl>
    </article>
   </div>
   <div className="ap-acct-side">
    <article className="ap-acct-card">
     <header><h2>Session</h2><span className="ap-neutral">{ROLE_LABEL[me.user.role]||me.user.role}</span></header>
     <div className="ap-acct-line"><span>Signed in as <b>{me.user.email}</b>. Signing out ends this session on this device only.</span><button type="button" className="live-secondary ap-acct-signout" onClick={onSignOut}>Sign out</button></div>
    </article>
    <article className="ap-acct-card">
     <header><h2>Plan</h2>{plan?.subscription?<span className="ap-paid">{plan.subscription.status==='active'?'Active':plan.subscription.status}</span>:<span className="ap-neutral">Not set</span>}</header>
     {plan?.subscription?<>
      <p className="ap-acct-plan"><b>{plan.subscription.plan_name}</b><small>{plan.subscription.monthly_price_inr===null?'Price not set':rupees(Math.round(plan.subscription.monthly_price_inr*100))+' a month'}</small></p>
      <dl className="ap-acct-facts">
       <div><dt>Started</dt><dd>{dateOr(plan.subscription.started_at,'Not recorded')}</dd></div>
       <div><dt>Tournaments</dt><dd>{plan.used_tournaments} run</dd></div>
       <div><dt>Students</dt><dd>{plan.used_students} active</dd></div>
      </dl>
     </>:<p className="ap-acct-empty">No plan is attached to this academy yet. Plans are set from Settings, and billing stays in test mode until it is switched on.</p>}
    </article>
   </div>
  </div>
 </div>;
}
