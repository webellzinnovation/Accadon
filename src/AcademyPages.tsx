import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';
import {AppDialog} from './AppDialog';

/* Three academy-owner pages built to EliteSpin's structure, section for section,
   in Accadon's kit: Players (list), Assessments (skills), Subscriptions. */

type Player={id:string;name:string;code:string;phone:string;email:string;dob:string|null;age:number|null;category:string;level:string;rating:number|null;sport:string;package_name:string|null;sessions_left:number|null;renewal_date:string|null;paid:boolean;guardians:number;entries:number;last_assessed:string|null};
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
const initials=(n:string)=>n.split(' ').map(w=>w[0]).slice(0,2).join('').toUpperCase();

function PageHead({title,sub,actions}:{title:string;sub:string;actions?:React.ReactNode}){
 return <header className="ap-head"><div><h1>{title}</h1><p>{sub}</p></div>{actions&&<div className="ap-actions">{actions}</div>}</header>;
}

/* ---------------- Players ---------------- */
export function PlayersPage(){
 const [d,setD]=useState<{players:Player[];counts:{players:number;parents:number};packages:string[];categories:string[]}|null>(null);
 const [error,setError]=useState(''),[view,setView]=useState<'players'|'parents'>('players');
 const [category,setCategory]=useState(''),[level,setLevel]=useState(''),[pkg,setPkg]=useState('');
 useEffect(()=>{void (async()=>{try{setD(await api('/academy/players') as typeof d)}catch(e){setError((e as Error).message)}})()},[]);
 if(error)return <p className="live-error" role="alert">{error}</p>;
 if(!d)return <p className="live-muted" role="status">Reading the players…</p>;
 const rows=d.players.filter(p=>(!category||p.category===category)&&(!level||p.level===level)&&(!pkg||p.package_name===pkg));
 return <div className="ap">
  <PageHead title="Players" sub={new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
   actions={<>
    <div className="ap-toggle" role="group" aria-label="Players or parents">
     <button type="button" aria-pressed={view==='players'} onClick={()=>setView('players')}>Players <b>{d.counts.players}</b></button>
     <button type="button" aria-pressed={view==='parents'} onClick={()=>setView('parents')}>Parents <b>{d.counts.parents}</b></button>
    </div>
    <button type="button" className="live-secondary">This month</button>
    <button type="button" className="live-secondary">Export</button>
    <button type="button" className="live-secondary">Trial session</button>
    <button type="button" className="button primary">+ Add new player</button>
   </>}/>
  <p className="ap-status">Live database · {d.counts.players} active players · every row is scoped to your academy</p>
  <div className="ap-filters">
   <label>Category<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">All categories</option>{d.categories.map(c=><option key={c} value={c}>{c}</option>)}</select></label>
   <label>Skill<select value={level} onChange={e=>setLevel(e.target.value)}><option value="">All levels</option>{['Advanced','Intermediate','Beginner','Not assessed'].map(l=><option key={l} value={l}>{l}</option>)}</select></label>
   <label>Package<select value={pkg} onChange={e=>setPkg(e.target.value)}><option value="">All packages</option>{d.packages.map(p=><option key={p} value={p}>{p}</option>)}</select></label>
   <span className="ap-count">{rows.length} shown</span>
  </div>
  {!rows.length?<div className="ap-empty"><h3>No players match these filters</h3><p>Clear a filter, or add a player to start their sessions, package and assessments.</p></div>:
   <ul className="ap-rows">{rows.map(p=><li key={p.id}>
    <div className="ap-row-main"><span className="ap-avatar">{initials(p.name)}</span><div className="ap-identity"><b>{p.name}</b><small>{p.code}</small></div></div>
    <div className="ap-row-facts">
     <div className="ap-cell"><small className="ap-label">Category</small><b>{p.category}</b></div>
     <div className="ap-cell"><small className="ap-label">Level</small><b>{p.level}</b></div>
     <div className="ap-cell"><small className="ap-label">Date of birth</small><b>{dateOr(p.dob,'Not set')}</b><small className="ap-muted">{p.age!==null?'Age '+p.age:''}</small></div>
     <div className="ap-cell"><small className="ap-label">Phone</small><b>{p.phone||'Not on record'}</b></div>
     <div className="ap-cell"><small className="ap-label">Email</small><b>{p.email||'Not on record'}</b></div>
     <div className="ap-cell"><small className="ap-label">Package</small><b>{p.package_name||'No package'}</b><small className="ap-muted">{p.sessions_left===null?'Sessions not tracked':p.sessions_left+' sessions left'}</small></div>
     <div className="ap-cell"><small className="ap-label">Renewal</small><b>{dateOr(p.renewal_date,'No renewal date set')}</b></div>
     <div className="ap-cell"><small className="ap-label">Payment</small><span className={p.paid?'ap-paid':'ap-unpaid'}>{p.paid?'Paid':'Unpaid'}</span></div>
    </div>
    <div className="ap-row-actions"><button type="button" className="live-secondary">View info</button><button type="button" className="live-secondary">History</button><button type="button" className="live-secondary">View as parent</button><button type="button" className="live-secondary">Edit</button></div>
   </li>)}</ul>}
  <footer className="ap-foot"><span>{d.counts.players} players · {d.counts.parents} parents linked</span><span>{d.players.filter(p=>!p.paid).length} unpaid · {d.players.filter(p=>!p.last_assessed).length} never assessed</span><button type="button" className="button primary">+ Add new player</button></footer>
  {view==='parents'&&<p className="ap-status">Parent view: {d.counts.parents} guardians are linked to these players. Each parent only ever sees their own children.</p>}
 </div>;
}

/* ---------------- Assessments ---------------- */
export function AssessmentsPage(){
 type Row={id:string;name:string;rating:number|null;level:string;logs:number;last_assessed:string|null;next_focus:string;last_coach:string|null;unlocked:boolean};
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
    <span className="ap-avatar">{initials(r.name)}</span>
    <div className="ap-identity"><b>{r.name}</b><small>{r.level}{r.rating?' · '+r.rating+'/5':''}</small></div>
    <div className="ap-contact"><small>{r.last_assessed?'Last assessed '+dateOr(r.last_assessed,''):'No assessment recorded yet'}</small><small className="ap-muted">{r.last_coach?'Coach '+r.last_coach:''}</small></div>
    <div className="ap-package"><small>{r.logs} log{r.logs===1?'':'s'}</small><small className="ap-muted">{r.next_focus||'No focus recorded'}</small></div>
    <div className="ap-renewal"><span className={r.unlocked?'ap-paid':'ap-neutral'}>{r.unlocked?'Open for weekly reviews':'Reviews open at Intermediate'}</span></div>
    <div className="ap-row-actions"><button type="button" className="live-secondary" onClick={()=>setAssessFor(r)}>Assess</button><button type="button" className="live-secondary">History</button></div>
   </li>)}</ul>}
  <footer className="ap-foot"><span>{d.totals.logs} logs · {d.totals.assessed} of {d.rows.length} players assessed</span><span>{d.totals.this_week} recorded in the last 7 days</span><button type="button" className="button primary" onClick={()=>setAssessFor(rows[0]||null)}>Daily assess</button></footer>
  {assessFor&&<AppDialog title={'Assess '+assessFor.name} onClose={()=>setAssessFor(null)}>
   <form className="tf" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void (async()=>{try{await api('/assessments','POST',{profile_id:assessFor.id,rating:Number(f.get('rating')),strengths:String(f.get('strengths')||''),focus:String(f.get('focus')||'')});setAssessFor(null);await load()}catch(err){setError((err as Error).message)}})()}}>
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
