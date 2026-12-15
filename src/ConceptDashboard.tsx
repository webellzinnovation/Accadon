import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';

/* Dashboard built to the reference layout he sent: hero card, then the schedule
   card, the six-cell snapshot and the money card in one row, then the action
   strip. Layout, proportions and density from the reference; every colour, size,
   radius and gap from the kit tokens. Same component for academy and platform. */

type Row={time:string;name:string;rating:string;role:string;tag:string};
type Cell={icon:string;value:string;label:string};
export type DashboardData={
 kicker:string;title:string;subtitle:string;image:string|null;pill:string;action:string;
 thumbs:{label:string;active?:boolean}[];
 days:{label:string;date:string;active?:boolean}[];
 rows:Row[];cells:Cell[];money:{figure:string;change:string;points:number[];badge:string;months:string[]};
 bottom:{label:string;figure:string;cta:string;offers:{logo:string;rating:string;year:string;price:string;cta:string}[]};
};

const blank=(kicker:string,title:string,subtitle:string):DashboardData=>({kicker,title,subtitle,image:null,pill:'Public page',action:'Create tournament',thumbs:[],days:[],rows:[],cells:[],money:{figure:'—',change:'',points:[],badge:'',months:[]},bottom:{label:'Needs your action',figure:'—',cta:'Open',offers:[]}});

const money=(paise:number)=>'₹'+Math.round(paise/100).toLocaleString('en-IN');
const dayLabel=(d:Date)=>d.toLocaleDateString(undefined,{weekday:'short'}).slice(0,3);
const shortDate=(d:Date)=>d.toLocaleDateString(undefined,{day:'numeric',month:'short'});

function Line({points}:{points:number[]}){
 if(points.length<2)return <div className="cd-chart cd-chart-empty"><span>No data for this month yet</span></div>;
 const max=Math.max(...points),min=Math.min(...points),span=max-min||1,w=300,h=90;
 const path=points.map((p,i)=>`${i?'L':'M'}${(i/(points.length-1))*w},${h-((p-min)/span)*h}`).join(' ');
 const lastX=w,lastY=h-((points[points.length-1]-min)/span)*h;
 return <svg className="cd-chart" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
  <path d={path} fill="none" stroke="var(--brand-purple)" strokeWidth="2"/>
  <circle cx={lastX-2} cy={lastY} r="4" fill="var(--action)"/>
 </svg>;
}

export function ConceptDashboard({role}:{role:'academy'|'platform'}){
 const [d,setD]=useState<DashboardData|null>(null),[error,setError]=useState('');
 useEffect(()=>{void (async()=>{
  try{
   if(role==='platform'){
    const [ov,acs]=await Promise.all([api('/console/overview'),api('/academies')]);
    const academies=acs.academies as {name:string;students:number;plan_name:string|null;tournaments_enabled:boolean}[];
    const data=blank('Platform','Every academy.','One console for the whole platform.');
    data.pill='Live data';data.action='Create academy';
    data.thumbs=[{label:'Academies',active:true},{label:'Plans'},{label:'Tournaments'},{label:'Accounts'}];
    data.cells=[
     {icon:'▦',value:String(ov.academies.total),label:'Academies'},
     {icon:'◍',value:String(ov.users.total),label:'Accounts'},
     {icon:'◈',value:String(ov.users.players),label:'Players'},
     {icon:'◇',value:String(ov.users.parents),label:'Parents'},
     {icon:'▤',value:String(ov.tournaments.total),label:'Tournaments'},
     {icon:'✓',value:String(ov.tournaments.published),label:'Published'}];
    data.money={figure:String(ov.organizers.total),change:'organisers on the platform',points:[],badge:'',months:[]};
    data.bottom={label:'Academies to open',figure:String(academies.length),cta:'Open academies',
     offers:academies.slice(0,4).map(a=>({logo:a.name.slice(0,2).toUpperCase(),rating:a.plan_name||'No plan',year:a.tournaments_enabled?'Tournaments on':'Tournaments off',price:String(a.students)+' students',cta:'Open'}))};
    data.days=[];data.rows=[];
    setD(data);return;
   }
   const [batches,tours,entries]=await Promise.all([api('/batches').catch(()=>({batches:[]})),api('/tournaments'),api('/entries').catch(()=>({entries:[]}))]);
   const data=blank('Academy admin','Your academy, today.','Sessions, players and money in one place.');
   data.thumbs=[{label:'Overview',active:true},{label:'Sessions'},{label:'Players'},{label:'Money'}];
   const today=new Date();
   data.days=[-1,0,1,2].map((o,i)=>{const x=new Date(today);x.setDate(today.getDate()+o);return {label:dayLabel(x),date:shortDate(x),active:i===1}});
   const bl=(batches.batches||[]) as {id:string;name:string;sport:string;schedule_label:string;venue:string;coach_name?:string|null}[];
   data.rows=bl.slice(0,4).map((b,i)=>({time:b.schedule_label?.split(/[–-]/)[0]?.trim()||'—',name:b.name,rating:b.sport.replace(/_/g,' '),role:b.coach_name?'Coach '+b.coach_name:'Coach not assigned',tag:i%2?'Batch':'Today'}));
   const players=(entries.entries||[]) as {participant_name?:string;player_name?:string;status:string}[];
   data.cells=[
    {icon:'◍',value:String(players.length||0),label:'Entries'},
    {icon:'▦',value:String(bl.length),label:'Batches'},
    {icon:'◈',value:String((tours.tournaments||[]).length),label:'Tournaments'},
    {icon:'◇',value:String((tours.tournaments||[]).filter((t:{status:string})=>t.status==='published').length),label:'Published'},
    {icon:'▤',value:'—',label:'Unpaid'},
    {icon:'✓',value:'—',label:'Never assessed'}];
   const t0=(tours.tournaments||[]) as {name:string;status:string;starts_on:string|null;sport:string}[];
   data.bottom={label:'Next on your calendar',figure:String(t0.length),cta:'Open tournaments',
    offers:t0.slice(0,4).map(t=>({logo:t.name.slice(0,2).toUpperCase(),rating:t.status,year:t.starts_on?.slice(0,10)||'No date',price:t.sport.replace(/_/g,' '),cta:'Open'}))};
   setD(data);
  }catch(e){setError((e as Error).message)}
 })()},[role]);
 if(error)return <p className="live-error" role="alert">{error}</p>;
 if(!d)return <p className="live-muted" role="status">Reading your dashboard…</p>;
 return <div className="cd">
  <section className="cd-hero">
   <div className="cd-hero-media" aria-hidden="true"/>
   <div className="cd-hero-scrim"/>
   <div className="cd-hero-top">
    <div><p className="cd-kicker">{d.kicker}</p><h1>{d.title}</h1><p className="cd-sub">{d.subtitle}</p></div>
    <div className="cd-hero-actions"><span className="cd-pill">{d.pill}</span><button type="button" className="cd-dark">{d.action}</button></div>
   </div>
   <div className="cd-thumbs">{d.thumbs.map((t,i)=><span key={t.label} className={t.active?'active':undefined}>{t.label}</span>)}</div>
  </section>
  <div className="cd-row">
   <section className="cd-card">
    <header><h2>Today's sessions</h2><button type="button" className="cd-icon" aria-label="Add a session">+</button></header>
    <div className="cd-days">{d.days.map(x=><span key={x.date} className={x.active?'active':undefined}><b>{x.label}</b><small>{x.date}</small></span>)}</div>
    <ul className="cd-timeline">{d.rows.map((r,i)=><li key={i}><time>{r.time}</time><div className="cd-person"><span className="cd-avatar">{r.name.slice(0,2).toUpperCase()}</span><div><b>{r.name}</b><small>{r.rating}</small><small className="cd-role">{r.role}</small></div><span className="cd-tag">{r.tag}</span></div></li>)}</ul>
    {!d.rows.length&&<p className="cd-empty">No sessions scheduled today. Add a batch to see it here.</p>}
   </section>
   <section className="cd-card">
    <header><h2>Snapshot</h2><button type="button" className="cd-icon" aria-label="Expand snapshot">↗</button></header>
    <div className="cd-cells">{d.cells.map(c=><div key={c.label}><span aria-hidden="true">{c.icon}</span><b>{c.value}</b><small>{c.label}</small></div>)}</div>
   </section>
   <section className="cd-card">
    <header><h2>{role==='platform'?'Organisers':"This month's money"}</h2><button type="button" className="cd-icon" aria-label="Expand money">↗</button></header>
    <p className="cd-figure">{d.money.figure}</p>
    <p className="cd-change">{d.money.change}</p>
    <Line points={d.money.points}/>
    {d.money.badge&&<span className="cd-badge">{d.money.badge}</span>}
    {d.money.months.length>0&&<div className="cd-months">{d.money.months.map(m=><span key={m}>{m}</span>)}</div>}
   </section>
  </div>
  <div className="cd-bottom">
   <section className="cd-card cd-offer">
    <p className="cd-offer-label">{d.bottom.label}</p>
    <p className="cd-figure">{d.bottom.figure}</p>
    <button type="button" className="cd-pill-dark">{d.bottom.cta}</button>
   </section>
   <div className="cd-offers">{d.bottom.offers.map(o=><article key={o.logo+o.price}><span className="cd-logo">{o.logo}</span><b>★ {o.rating}</b><small>{o.year}</small><strong>{o.price}</strong><span className="cd-cta">{o.cta} ↗</span></article>)}</div>
  </div>
 </div>;
}
