import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';

/* Academy dashboard, EliteSpin's composition section for section — summary cards,
   needs attention, today's sessions, the money block, then the player rows — in
   Accadon's kit. Every tile carries a label, a number and a line saying what it
   means or what to do about it. */

type Row={id:string;name:string;photo_url:string|null;package_name:string|null;sessions_left:number|null;renewal_date:string|null;days_to_renewal:number|null;paid:boolean;assessed:boolean};
type Batch={id:string;name:string;sport:string;schedule_label:string;venue:string;coach_name:string|null;members:number;present_today:number};
type Need={name:string;reason:string;renewal_date:string|null};
type Data={totals:{players:number;expiring:number;overdue:number;unpaid:number;unassessed:number;present_today:number;marked_today:number};
 money:{months:string[];paise:number[];unpaid_paise:number;unpaid_count:number};batches:Batch[];players:Row[];needs:Need[]};

const rupees=(p:number)=>'₹'+Math.round(p/100).toLocaleString('en-IN');
const dateOf=(d:string|null)=>d?new Date(d+'T00:00:00').toLocaleDateString(undefined,{day:'numeric',month:'short'}):'Not set';

export function AcademyDashboard(){
 const [d,setD]=useState<Data|null>(null),[error,setError]=useState('');
 useEffect(()=>{void (async()=>{try{setD(await api('/academy/dashboard') as Data)}catch(e){setError((e as Error).message)}})()},[]);
 if(error)return <p className="live-error" role="alert">{error}</p>;
 if(!d)return <p className="live-muted" role="status">Reading your academy…</p>;
 const t=d.totals;
 const thisMonth=d.money.paise[d.money.paise.length-1]||0;
 const cards=[
  {label:'Enrolled players',value:String(t.players),hint:'Active memberships in your academy'},
  {label:'Expiring this week',value:String(t.expiring),hint:t.expiring?'Renewals due in the next 7 days':'No renewal due this week'},
  {label:'Overdue',value:String(t.overdue),hint:t.overdue?'Renewal date has passed':'Nothing past its renewal date'},
  {label:'Unpaid',value:String(t.unpaid),hint:d.money.unpaid_paise?rupees(d.money.unpaid_paise)+' outstanding':'No money outstanding'},
  {label:'Never assessed',value:String(t.unassessed),hint:t.unassessed?'No skill assessment recorded yet':'Every player has an assessment'},
  {label:'Present today',value:t.present_today+' / '+t.marked_today,hint:t.marked_today?'Marked sessions today':'No attendance marked yet today'}];
 return <div className="ad">
  <section className="ad-cards">{cards.map(c=><article key={c.label}><small>{c.label}</small><strong>{c.value}</strong><span>{c.hint}</span></article>)}</section>

  <section className="ad-panel">
   <header><h2>Needs attention</h2><span className="ad-count">{d.needs.length}</span></header>
   {!d.needs.length?<p className="ad-empty">Nothing needs you right now. Unpaid players, renewals inside 7 days and players never assessed appear here.</p>
    :<ul className="ad-needs">{d.needs.map(n=><li key={n.name}><span className="ad-avatar">{n.name.slice(0,2).toUpperCase()}</span><b>{n.name}</b><span className="ad-reason">{n.reason}</span><small>{n.renewal_date?'Renewal '+dateOf(n.renewal_date):''}</small></li>)}</ul>}
  </section>

  <section className="ad-panel">
   <header><h2>Today's sessions</h2><span className="ad-count">{d.batches.length}</span></header>
   {!d.batches.length?<p className="ad-empty">No batches yet. Create a batch to see today's sessions and mark attendance here.</p>
    :<ul className="ad-sessions">{d.batches.map(b=><li key={b.id}><div><b>{b.name}</b><small>{b.sport.replace(/_/g,' ')} · {b.schedule_label||'No time set'} · {b.venue||'No venue'}</small><small className="ad-muted">{b.coach_name?'Coach '+b.coach_name:'No coach assigned'}</small></div><span className="ad-tag">{b.present_today} / {b.members} present</span></li>)}</ul>}
  </section>

  <section className="ad-panel ad-money">
   <header><h2>Money this month</h2></header>
   <div className="ad-money-figures">
    <div><small>Collected</small><strong>{rupees(thisMonth)}</strong></div>
    <div><small>Outstanding</small><strong>{rupees(d.money.unpaid_paise)}</strong><span>{d.money.unpaid_count} unpaid</span></div>
   </div>
   <div className="ad-months">{d.money.months.map((m,i)=><span key={m}><b>{m.slice(5)}</b><i style={{height:Math.max(6,Math.round((d.money.paise[i]/(Math.max(...d.money.paise,1)))*64))+'px'}}/><small>{rupees(d.money.paise[i])}</small></span>)}</div>
   {!d.money.months.length&&<p className="ad-empty">No payments recorded yet. Collected money appears here by month.</p>}
  </section>

  <section className="ad-panel">
   <header><h2>Players</h2><span className="ad-count">{d.players.length}</span></header>
   {!d.players.length?<p className="ad-empty">No players yet. Add a player to start their sessions, renewal and assessments.</p>
    :<div className="ad-table"><table><thead><tr><th>Player</th><th>Package</th><th>Sessions left</th><th>Renewal</th><th>Paid</th></tr></thead>
     <tbody>{d.players.map(p=><tr key={p.id}><td><span className="ad-avatar">{p.name.slice(0,2).toUpperCase()}</span>{p.name}</td><td>{p.package_name||'No package'}</td><td>{p.sessions_left===null?'—':p.sessions_left}</td><td>{dateOf(p.renewal_date)}</td><td><span className={p.paid?'ad-paid':'ad-unpaid'}>{p.paid?'Paid':'Unpaid'}</span></td></tr>)}</tbody></table></div>}
  </section>
 </div>;
}
