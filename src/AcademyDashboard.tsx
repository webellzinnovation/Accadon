import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';
import {KitIcon} from './KitIcon';

/* Academy dashboard, built to the reference layout: a welcome line, a row of
   meters, three icon figures, then three columns of mixed-height cards and a
   week strip. The reference's purple and navy are close to the kit's, so the
   kit's tokens are used rather than a second palette. Every number comes from
   the academy's own records. */
type Row={id:string;name:string;photo_url:string|null;package_name:string|null;sessions_left:number|null;renewal_date:string|null;days_to_renewal:number|null;paid:boolean;assessed:boolean};
type Batch={id:string;name:string;sport:string;schedule_label:string;venue:string;coach_name:string|null;members:number;present_today:number};
type Need={name:string;reason:string;renewal_date:string|null};
type Data={totals:{players:number;expiring:number;overdue:number;unpaid:number;unassessed:number;present_today:number;marked_today:number};
 money:{months:string[];paise:number[];unpaid_paise:number;unpaid_count:number};batches:Batch[];players:Row[];needs:Need[]};

const rupees=(p:number)=>'₹'+Math.round(p/100).toLocaleString('en-IN');
/* Amounts are stored in paise. Convert once, then abbreviate the rupees, so the
   bar labels and the total above them can never disagree by a factor of a hundred. */
const rupeesShort=(paise:number)=>{const r=paise/100;return r>=10000000?'₹'+(r/10000000).toFixed(1)+'Cr':r>=100000?'₹'+(r/100000).toFixed(1)+'L':r>=1000?'₹'+(r/1000).toFixed(1)+'k':'₹'+Math.round(r)};
const initials=(n:string)=>n.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'A';
const monthName=(m:string)=>{const [y,mm]=m.split('-');return new Date(Number(y),Number(mm)-1,1).toLocaleDateString(undefined,{month:'short'})};
const pctOf=(n:number,total:number)=>total?Math.max(0,Math.min(100,Math.round(n/total*100))):0;
const plural=(n:number,one:string,many:string)=>n+' '+(n===1?one:many);
/* Every profile has a portrait in the demo. A real upload replaces it; until
   then the image is served from the repo, never hotlinked. */
const PORTRAITS=['owner','coach','parent','player'];
const portraitFor=(seed:string)=>'/portraits/portrait-'+PORTRAITS[Math.abs([...seed].reduce((a,c)=>a+c.charCodeAt(0),0))%PORTRAITS.length]+'.jpg';

function Avatar({name,photo,size}:{name:string;photo?:string|null;size?:number}){
 const [failed,setFailed]=useState(false);
 const src=photo||portraitFor(name);
 const px=size||40;
 return <span className="dx-avatar" style={{width:px,height:px,flexBasis:px}}>
  {failed?initials(name):<img src={src} alt="" onError={()=>setFailed(true)}/>}
 </span>;
}

function Meter({label,pct}:{label:string;pct:number}){
 return <div className="dx-chip">
  <small>{label}</small>
  <div className="dx-meter" role="img" aria-label={label+' '+pct+'%'}><span style={{width:Math.max(pct,0)+'%'}}/></div>
  <b>{pct}%</b>
 </div>;
}

export function AcademyDashboard(){
 const [d,setD]=useState<Data|null>(null),[error,setError]=useState(''),[academy,setAcademy]=useState(''),[who,setWho]=useState('');
 const [open,setOpen]=useState('renewals');
 useEffect(()=>{void (async()=>{try{
  const [board,me]=await Promise.all([api('/academy/dashboard') as Promise<Data>,api('/me') as Promise<{user:{display_name:string};academy?:{name:string}}>]);
  setD(board);setAcademy(me.academy?.name||'your academy');setWho(me.user?.display_name||'')
 }catch(e){setError((e as Error).message)}})()},[]);
 if(error)return <p className="live-error" role="alert">{error}</p>;
 if(!d)return <div className="dx" aria-busy="true"><p className="live-muted" role="status">Reading the dashboard…</p><div className="dx-stats">{[0,1,2].map(i=><div key={i} className="ap-skeleton" aria-hidden="true"/>)}</div></div>;
 const t=d.totals;
 const renewals=t.expiring+t.overdue;
 const attendance=pctOf(t.present_today,t.marked_today);
 const readiness=pctOf(t.players-t.unpaid,t.players);
 const assessed=pctOf(t.players-t.unassessed,t.players);
 const lastBars=d.money.paise.slice(-7),labels=d.money.months.slice(-7);
 const peak=Math.max(1,...lastBars);
 const rows=[
  {id:'renewals',label:'Renewals due',value:renewals,note:t.overdue?plural(t.overdue,'renewal','renewals')+' overdue':'Nothing overdue'},
  {id:'unpaid',label:'Unpaid fees',value:t.unpaid,note:d.money.unpaid_paise?rupees(d.money.unpaid_paise)+' pending':'Nothing pending'},
  {id:'unassessed',label:'Never assessed',value:t.unassessed,note:'Starting point not recorded'},
  {id:'today',label:'Sessions today',value:t.present_today,note:plural(t.marked_today,'player','players')+' marked'}
 ];
 const severity=(reason:string)=>reason.startsWith('Payment')||reason.includes('overdue')?'is-danger':reason.startsWith('Never')?'is-pending':'is-ok';
 return <div className="dx">
  <header className="dx-welcome">
   <h1>Welcome back</h1>
   <p>{academy} · {new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long',year:'numeric'})} · {plural(t.players,'player','players')} on the roster</p>
  </header>

  <section className="dx-chips" aria-label="At a glance">
   <Meter label="Attendance today" pct={attendance}/>
   <Meter label="Fees collected" pct={readiness}/>
   <Meter label="Assessed" pct={assessed}/>
   <Meter label="Renewals due" pct={pctOf(renewals,t.players)}/>
  </section>

  <section className="dx-stats">
   <article><span className="dx-stat-icon"><KitIcon name="people"/></span><div><b>{t.players}</b><small>Players</small></div></article>
   <article><span className="dx-stat-icon"><KitIcon name="calendar"/></span><div><b>{d.batches.length}</b><small>{d.batches.length===1?'Batch':'Batches'}</small></div></article>
   <article><span className="dx-stat-icon"><KitIcon name="target"/></span><div><b>{d.money.unpaid_count}</b><small>{d.money.unpaid_count===1?'Fee pending':'Fees pending'}</small></div></article>
  </section>

  <div className="dx-grid">
   <div className="dx-col">
    <article className="dx-profile">
     <div className="dx-profile-photo"><Avatar name={who||academy} size={96}/></div>
     <div className="dx-profile-foot"><b>{who||academy}</b><small>Academy admin · {academy}</small><span className="dx-pill">{rupees(lastBars.slice(-1)[0]||0)} this month</span></div>
    </article>
    <article className="dx-accordion">
     {rows.map(r=><div key={r.id} className={'dx-acc-row'+(open===r.id?' is-open':'')}>
      <button type="button" aria-expanded={open===r.id} onClick={()=>setOpen(open===r.id?'':r.id)}><span>{r.label}</span><b>{r.value}</b><KitIcon name="down"/></button>
      {open===r.id&&<p>{r.note}</p>}
     </div>)}
    </article>
   </div>

   <div className="dx-col">
    <article className="dx-card">
     <header><h2>Fees collected</h2><span className="dx-open"><KitIcon name="arrow"/></span></header>
     <div className="dx-big"><b>{rupees(lastBars.slice(-1)[0]||0)}</b><span className="dx-delta">This month</span></div>
     <div className="dx-bars">{lastBars.map((v,i)=><span key={i} title={labels[i]+': '+rupees(v)}><em>{rupeesShort(v)}</em><i style={{height:Math.max(8,Math.round(v/peak*100))+'%'}}/></span>)}</div>
     <div className="dx-bar-labels">{labels.map((m,i)=><small key={i}>{monthName(m)}</small>)}</div>
    </article>
    <article className="dx-card dx-ring-card">
     <header><h2>Attendance today</h2><span className="dx-open"><KitIcon name="arrow"/></span></header>
     <div className="dx-ring" style={{['--pct' as string]:attendance+'%'} as React.CSSProperties}><div><b>{attendance}%</b><small>{t.present_today} of {t.marked_today} marked</small></div></div>
    </article>
   </div>

   <div className="dx-col">
    <article className="dx-card">
     <header><h2>Roster readiness</h2><b className="dx-pct">{readiness}%</b></header>
     <div className="dx-segments">
      {[{label:'Paid',n:t.players-t.unpaid,cls:'is-paid'},{label:'Renewing soon',n:t.expiring,cls:'is-renew'},{label:'Overdue',n:t.overdue,cls:'is-over'}].map(r=>
       <div key={r.label}><div className="dx-seg-head"><small>{r.label}</small><b>{r.n}</b></div><div className={'dx-seg-track '+r.cls}><i style={{width:pctOf(r.n,t.players)+'%'}}/></div></div>)}
     </div>
    </article>
    <article className="dx-navy">
     <header><h2>Needs attention</h2><b>{d.needs.length}</b></header>
     <ul>{d.needs.map((n,i)=><li key={i}><span className={'dx-navy-dot '+severity(n.reason)}><KitIcon name={severity(n.reason)==='is-danger'?'alert':'clock'}/></span><div><b>{n.name}</b><small>{n.reason}</small></div></li>)}
      {!d.needs.length&&<li><span className="dx-navy-dot is-ok"><KitIcon name="check"/></span><div><b>Nothing needs attention</b><small>Every player is paid, renewed and assessed</small></div></li>}</ul>
    </article>
   </div>
  </div>

  <section className="dx-week">
   <header><h2>This week</h2><small>{plural(d.batches.length,'batch','batches')} on the timetable</small></header>
   <div className="dx-week-grid">
    {d.batches.slice(0,6).map(b=><article key={b.id} className="dx-event">
     <div><b>{b.name}</b><small>{b.schedule_label||'No time set'} · {b.venue||'No venue'} · {b.coach_name||'No coach'}</small></div>
     <span className="dx-event-count">{b.present_today}/{b.members}</span>
    </article>)}
    {!d.batches.length&&<p className="dx-empty">No batches yet. Create one to see the week here.</p>}
   </div>
  </section>
 </div>;
}
