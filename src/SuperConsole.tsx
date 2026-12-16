import {useEffect,useState} from 'react';
import {AppDialog} from './AppDialog';
import {plural} from './plural';
import {KitFormSelect} from './KitPickers';
import {KitIcon} from './KitIcon';
import {Brand} from './Brand';
import {AppShell} from './AppShell';
import {NotificationBell} from './NotificationBell';
import {api,formValues} from './LiveWorkspace';
type User={id:string;email:string;display_name:string;role:string;academy_id:string|null;active?:boolean};
type Academy={id:string;name:string;city:string;published?:boolean;onboarding_step?:number;approval_status?:'pending'|'approved'|'rejected';plan_id?:string|null;plan_name?:string|null;plan_status?:string|null;students?:number;tournaments_enabled?:boolean};
type Plan={id:string;name:string;monthly_price_inr:number;limits:{students?:number|null;gst_percent?:number;tournaments?:number|null;website?:boolean;custom_domain?:boolean;staff_seats?:number|null};active:boolean;sort:number};
type Subscription={status:string;tournaments_credit:number;started_at:string;plan_id:string;plan_name:string;monthly_price_inr:number;limits:Plan['limits']}|null;
const views=[['overview','Overview'],['academies','Academies'],['plans','Plans & subscriptions'],['tournaments','Tournaments'],['users','Users & roles'],['account','My account']] as const;
const statusChip=(s:string)=>'ui-chip '+(s==='active'||s==='published'?'green':s==='cancelled'||s==='past_due'?'red':'amber');

/* One form for adding a plan and for editing one, because the card knows more
   about a plan than the old price-only prompt did: if the card can show it, the
   form has to be able to edit it. Feature lines are a list, since the card
   renders them as separate bullets. */
function PlanForm({initial,onSubmit,busy}:{initial:Plan|null;onSubmit:(v:Record<string,unknown>)=>void;busy:boolean}){
 const l=(initial?.limits||{}) as {students?:number|null;staff_seats?:number|null;website?:boolean;custom_domain?:boolean;features?:string[]};
 const [features,setFeatures]=useState<string[]>(Array.isArray(l.features)?l.features:[]);
 return <form className="tf plan-form" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);
  const num=(k:string)=>{const v=String(f.get(k)||'').trim();return v===''?null:Number(v)};
  const limits:Record<string,unknown>={students:num('students'),staff_seats:num('staff_seats'),gst_percent:18,website:f.get('website')==='on',custom_domain:f.get('custom_domain')==='on'};
  const clean=features.map(x=>x.trim()).filter(Boolean);
  if(clean.length||Array.isArray(l.features))limits.features=clean;
  onSubmit({...(initial?{}:{id:String(f.get('id')||'').trim()}),name:String(f.get('name')||'').trim(),monthly_price_inr:Number(f.get('monthly_price_inr')),sort:Number(f.get('sort')||0),limits});}}>
  <label>Plan id (stable slug)<input name="id" required pattern="[a-z0-9-]{2,40}" defaultValue={initial?.id||''} readOnly={!!initial} placeholder="academy-plus"/></label>
  <label>Name<input name="name" required minLength={2} maxLength={60} defaultValue={initial?.name||''}/></label>
  <label>Monthly price (INR)<input name="monthly_price_inr" type="number" min={0} required defaultValue={initial?.monthly_price_inr??0}/></label>
  <label>Players included (blank = unlimited)<input name="students" type="number" min={1} defaultValue={l.students??''}/></label>
  <label>Staff seats (blank = unlimited)<input name="staff_seats" type="number" min={0} defaultValue={l.staff_seats??''}/></label>
  <label>Sort order<input name="sort" type="number" min={0} max={999} defaultValue={initial?.sort??0}/></label>
  <label className="live-checkbox"><input type="checkbox" name="website" defaultChecked={!!l.website}/>Website builder included</label>
  <label className="live-checkbox"><input type="checkbox" name="custom_domain" defaultChecked={!!l.custom_domain}/>Custom domain allowed</label>
  <fieldset className="plan-features"><legend>Feature lines</legend>
   {features.map((f,i)=><div className="plan-feature-row" key={i}>
    <input value={f} onChange={e=>setFeatures(v=>v.map((x,j)=>j===i?e.target.value:x))} placeholder="What this plan includes" aria-label={'Feature '+(i+1)}/>
    <button type="button" className="live-secondary" aria-label={'Remove feature '+(i+1)} onClick={()=>setFeatures(v=>v.filter((_,j)=>j!==i))}>Remove</button>
   </div>)}
   <button type="button" className="live-secondary" onClick={()=>setFeatures(v=>[...v,''])}>+ Add feature line</button>
  </fieldset>
  <div className="live-form-actions"><button className="button primary" disabled={busy}>{busy?'Saving…':(initial?'Save plan':'Create plan')}</button></div>
 </form>;
}

export function planSummary(p:Plan){const l=p.limits||{};return [l.students==null?'Unlimited students':l.students+' students','Unlimited tournaments',l.website?'Website':'No website',l.custom_domain?'Custom domain':'No custom domain',l.staff_seats==null?'Unlimited staff':l.staff_seats+' staff seats'].join(' · ')}
export function SubscriptionCard({sub,used,studentsUsed}:{sub:Subscription;used?:number;studentsUsed?:number}){
 if(!sub)return <p className="live-muted">No subscription yet. Assign a plan below.</p>;
 return <section className="ap-figures"><article><small>Plan</small><strong>{sub.plan_name}</strong><span>₹{sub.monthly_price_inr}/month{sub.monthly_price_inr>0?' + 18% GST':''} · {sub.status}</span></article><article><small>Tournaments</small><strong>Unlimited</strong><span>{used!==undefined?`${used} published or completed · always free`:'Always free on every plan'}</span></article><article><small>Students</small><strong>{sub.limits?.students==null?'Unlimited':studentsUsed!==undefined?`${studentsUsed} of ${sub.limits.students}`:`Up to ${sub.limits.students}`}</strong><span>{sub.limits?.students==null?'Plan has no cap':'Upgrade to add more'}</span></article><article><small>Website</small><strong>{sub.limits?.website?'Included':'Not included'}</strong><span>{sub.limits?.website?(sub.limits?.custom_domain?'Custom domain allowed':'Accadon subdomain only'):'Professional plan only'}</span></article></section>}
/* The console wears the same head and figure tiles as every other page: one
   heading step, one italic accent word, figures as tiles, never a bare gap. */
function ConsoleHead({eyebrow,title,sub,actions}:{eyebrow:string;title:React.ReactNode;sub:string;actions?:React.ReactNode}){
 return <header className="ap-head"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{sub}</p></div>{actions&&<div className="ap-actions">{actions}</div>}</header>;
}
/* one italic accent word per headline, never the whole line: a single-word title
   stays ink, because italicising it would make the entire heading the accent. */
const emph=(t:string)=>{
 const w=t.split(' ');
 if(w.length<2)return <>{t}</>;
 return <>{w.map((x,i)=>i===w.length-1?<em key={i} className="ap-em">{x}</em>:<span key={i}>{x} </span>)}</>;
};
export function SuperConsole({user,signOut}:{user:User;signOut:()=>Promise<void>}){
 const [view,setView]=useState<string>('overview'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [overview,setOverview]=useState<{academies:{total:number;live:number;onboarding:number};users:{total:number;players:number;parents:number;staff:number};tournaments:{total:number;published:number};organizers:{total:number}}|null>(null);
 const [academies,setAcademies]=useState<Academy[]>([]),[plans,setPlans]=useState<Plan[]>([]),[users,setUsers]=useState<(User&{academy_name?:string;organizer_plan_id?:string;organizer_plan_status?:string;organizer_credits?:number})[]>([]),[tournaments,setTournaments]=useState<{id:string;name:string;sport:string;status:string;academy_name:string;starts_on:string|null}[]>([]);
 const [selected,setSelected]=useState<string|null>(null),[detail,setDetail]=useState<{academy:Academy;staff:User[];counts:{tournaments:number;entries:number;members:number};subscription:Subscription;activity:{action:string;created_at:string;display_name:string}[]}|null>(null);
 const [roleFilter,setRoleFilter]=useState(''),[academyFilter,setAcademyFilter]=useState(''),[query,setQuery]=useState('');
 const [planEdit,setPlanEdit]=useState<string|null>(null);
 const [planForm,setPlanForm]=useState<{mode:'new'}|{mode:'edit';plan:Plan}|null>(null);
 async function run(fn:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await fn()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function load(){await run(async()=>{
  const [ov,acs,pls,ts]=await Promise.all([api('/console/overview'),api('/academies'),api('/console/plans'),api('/tournaments')]);
  setOverview(ov);setAcademies(acs.academies);setPlans(pls.plans);setTournaments(ts.tournaments);
  const params=new URLSearchParams();if(roleFilter)params.set('role',roleFilter);if(academyFilter)params.set('academy_id',academyFilter);if(query)params.set('q',query);
  setUsers((await api('/console/users?'+params)).users);
  if(selected)setDetail(await api('/console/academies/'+selected));
 })}
 useEffect(()=>{void load()},[roleFilter,academyFilter,selected]);
 async function openAcademy(id:string){setSelected(id);setView('academy-detail')}
 return <AppShell scope="console" brand="Platform console" role="Superadmin" items={views.map(([id,label])=>({id,label}))} active={view} onSelect={id=>{setView(id);setError('');setNotice('')}} user={{name:user.display_name,email:user.email}} onSignOut={()=>void run(signOut)}><section className="console-main">
 {error&&<p className="live-error" role="alert">{error}</p>}{notice&&<p className="live-notice" role="status">{notice}</p>}
 {view==='overview'&&overview&&<><ConsoleHead eyebrow="SUPERADMIN / PLATFORM" title={emph('Platform overview')} sub="Real counts from the live database. No sample rows are shown here."/>
 <section className="ap-figures"><article><small>Academies</small><strong>{overview.academies.total}</strong><span>{overview.academies.live} live · {overview.academies.onboarding} onboarding</span></article><article><small>Accounts</small><strong>{overview.users.total}</strong><span>{plural(overview.users.staff,'staff','staff')} · {plural(overview.users.players,'player')} · {plural(overview.users.parents,'parent')}</span></article><article><small>Tournaments</small><strong>{overview.tournaments.total}</strong><span>{overview.tournaments.published} published</span></article><article><small>Organizers</small><strong>{overview.organizers.total}</strong><span>Independent organizers</span></article></section>
 <div className="live-stage-note"><b>Console scope</b><p>This console holds only platform pages: academies, plans & subscriptions, tournament oversight, and account roles. Academy day-to-day work stays inside each academy workspace - open one with "View as academy admin" from an academy's detail page.</p></div></>}
 {view==='academies'&&<><ConsoleHead eyebrow="SUPERADMIN / ACADEMIES" title={emph('Academies')} sub="Every academy on the platform. Open one to edit it, manage its subscription, or view it as its admin."/>
 <section className="live-form-card live-wide-form"><h2>Create an academy</h2><form onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const v=formValues(e);void run(async()=>{await api('/academies','POST',v);form.reset();await load();setNotice('Academy created. Assign a plan from its detail page.')})}}><label>Academy name<input name="name" required minLength={2} maxLength={120}/></label><label>City<input name="city" maxLength={120}/></label><KitFormSelect label="Plan" name="plan_id" defaultValue="free" options={plans.filter(p=>p.active).map(p=>({value:p.id,label:p.name+' · ₹'+p.monthly_price_inr+'/mo'}))}/><label>Owner name<input name="owner_name" minLength={2} maxLength={100} placeholder="The academy's first admin"/></label><label>Owner email<input name="owner_email" type="email" maxLength={200} placeholder="owner@academy.test"/></label><label>Temporary password<input name="owner_password" type="password" minLength={12} maxLength={128} autoComplete="new-password"/><small>At least 12 characters. Give it to the owner; they change it from their own account page.</small></label><button className="button primary" disabled={busy}>Create academy</button></form></section>
 {!academies.length?<div className="ap-empty"><h3>No academies yet</h3><p>Create one above, or approve a registration from the partner portal. Nothing is shown here that is not in the database.</p></div>:
  <div className="ap-list">{academies.map(a=><div className="ap-list-row" key={a.id}>
   <div className="ap-row-main"><span className={'ui-chip '+(a.approval_status==='pending'?'amber':a.approval_status==='rejected'?'red':a.published===false?'amber':'green')}>{a.approval_status==='pending'?'Pending approval':a.approval_status==='rejected'?'Not approved':a.published===false?'Onboarding':'Live'}</span>
    <div className="ap-row-name">{a.name}</div>
    <div className="ap-row-sub">{a.city||'City not set'} · {a.plan_name||'No plan'}{a.plan_status?' · '+a.plan_status:''} · {a.students??0} active · {a.tournaments_enabled===false?'tournaments switched off':'tournaments allowed'}</div></div>
   <div className="ap-row-end">{a.approval_status==='pending'&&<button className="button primary" disabled={busy} onClick={()=>void run(async()=>{await api(`/academies/${a.id}/approval`,'PATCH',{status:'approved'});await load();setNotice(`${a.name} approved.`)})}>Approve</button>}
    {a.approval_status==='pending'&&<button className="live-secondary" disabled={busy} onClick={()=>void run(async()=>{await api(`/academies/${a.id}/approval`,'PATCH',{status:'rejected'});await load();setNotice(`${a.name} marked not approved.`)})}>Reject</button>}
    <button className="live-secondary" onClick={()=>void openAcademy(a.id)}>Open academy ↗</button></div></div>)}</div>}</>}
 {view==='academy-detail'&&detail&&<><ConsoleHead eyebrow="SUPERADMIN / ACADEMY" title={<>{detail.academy.name}</>} sub={(detail.academy.city||'City not set')+' · '+plural(detail.counts.tournaments,'tournament')+' · '+plural(detail.counts.entries,'entry','entries')+' · '+plural(detail.counts.members,'member')} actions={<button className="live-secondary" onClick={()=>{setSelected(null);setView('academies')}}>← All academies</button>}/>
 <div className="live-record-actions"><button className={detail.academy.tournaments_enabled===false?'button primary':'live-secondary'} disabled={busy} onClick={()=>void run(async()=>{const on=detail.academy.tournaments_enabled===false;await api(`/console/academies/${detail.academy.id}/tournaments`,'PATCH',{enabled:on});await load();setNotice(on?'Tournament running switched on for this academy.':'Tournament running switched off for this academy. Creating or publishing an event is now refused.')})}>{detail.academy.tournaments_enabled===false?'Switch tournaments on':'Switch tournaments off'}</button><button className="button primary" disabled={busy} onClick={()=>{if(window.confirm(`Open ${detail.academy.name} as its academy admin? Your superadmin session pauses for up to 2 hours and every action is recorded.`))void run(async()=>{await api(`/console/academies/${detail.academy.id}/impersonate`,'POST',{});window.location.assign(`${import.meta.env.BASE_URL}app`)})}}>View as academy admin ↗</button></div>
 <div className="console-columns"><section className="live-form-card"><h2>Academy details</h2><form onSubmit={e=>{e.preventDefault();const v=formValues(e);void run(async()=>{await api(`/console/academies/${detail.academy.id}`,'PATCH',{name:v.name,city:v.city,published:v.published==='on'});await load();setNotice('Academy saved.')})}}><label>Name<input name="name" defaultValue={detail.academy.name} required minLength={2} maxLength={120}/></label><label>City<input name="city" defaultValue={detail.academy.city} maxLength={120}/></label><label className="live-checkbox"><input type="checkbox" name="published" defaultChecked={detail.academy.published!==false}/>Published (visible in the academy directory)</label><button className="button primary" disabled={busy}>Save academy</button></form></section>
 <section className="live-form-card"><h2>Subscription</h2><SubscriptionCard sub={detail.subscription}/>
 <form onSubmit={e=>{e.preventDefault();const v=formValues(e);void run(async()=>{await api(`/console/academies/${detail.academy.id}/subscription`,'PUT',{plan_id:v.plan_id,status:v.status,notes:v.notes||undefined});await load();setNotice('Subscription saved.')})}}><KitFormSelect label="Plan" name="plan_id" defaultValue={detail.subscription?.plan_id||'free'} options={plans.filter(p=>p.active).map(p=>({value:p.id,label:p.name+' · ₹'+p.monthly_price_inr+'/mo'}))}/><KitFormSelect label="Status" name="status" defaultValue={detail.subscription?.status||'trial'} options={['trial','active','past_due','cancelled']}/><label>Notes<input name="notes" maxLength={500} defaultValue=""/></label><button className="button primary" disabled={busy}>Save subscription</button></form></section></div>
 <section className="live-form-card live-wide-form"><h2>Staff</h2><div className="ap-tiles">{detail.staff.map(s=><article className="ap-tile" key={s.id}><span className={'ui-chip '+(s.active?'green':'red')}>{s.active?'Active':'Disabled'}</span><h3>{s.display_name}</h3><p>{s.email}</p><b>{s.role}</b></article>)}</div></section>
 <section className="live-form-card live-wide-form"><h2>Recent activity</h2>{!detail.activity.length?<p className="live-muted">No recorded actions for this academy yet.</p>:<ul className="console-activity">{detail.activity.map((e,i)=><li key={i}><b>{e.display_name}</b> {e.action.replaceAll('_',' ')} <small>{new Date(e.created_at).toLocaleString()}</small></li>)}</ul>}</section></>}
 {view==='plans'&&<><ConsoleHead eyebrow="SUPERADMIN / PLANS" title={emph('Plans & subscriptions')} sub="The packages academies subscribe to. Assign a plan to an academy from its detail page." actions={<button className="button primary" disabled={busy} onClick={()=>setPlanForm({mode:'new'})}>+ Add plan</button>}/>
 <div className="ap-tiles">{plans.map(p=><article className="ap-tile" key={p.id}><span className={'ui-chip '+(p.active?'green':'red')}>{p.active?'Sellable':'Hidden'}</span><h3>{p.name} · ₹{p.monthly_price_inr}/mo{p.monthly_price_inr>0?' + 18% GST':''}</h3><p>{planSummary(p)}</p>{Array.isArray((p.limits as {features?:string[]})?.features)&&((p.limits as {features?:string[]}).features||[]).length>0&&<ul className="plan-features-list">{((p.limits as {features?:string[]}).features||[]).map((f,i)=><li key={i}>{f}</li>)}</ul>}<div className="live-record-actions"><button className="live-secondary" disabled={busy} onClick={()=>setPlanForm({mode:'edit',plan:p})}>Edit plan</button><button className="live-secondary" disabled={busy} onClick={()=>void run(async()=>{await api('/console/plans/'+p.id,'PATCH',{active:!p.active});await load()})}>{p.active?'Hide from new sales':'Make sellable'}</button></div></article>)}</div>
 {planForm&&<AppDialog title={planForm.mode==='new'?'Add a plan':'Edit '+planForm.plan.name} onClose={()=>setPlanForm(null)}>
  <PlanForm busy={busy} initial={planForm.mode==='edit'?planForm.plan:null} onSubmit={v=>void run(async()=>{
   if(planForm.mode==='new'){await api('/console/plans','POST',v as Record<string,unknown>);setNotice('Plan created. Assign it from an academy detail page.')}
   else{const {id:_,...patch}=v as Record<string,unknown>;await api('/console/plans/'+planForm.plan.id,'PATCH',patch);setNotice('Plan updated.')}
   setPlanForm(null);await load();
  })}/>
 </AppDialog>}</>}
 {view==='tournaments'&&<><ConsoleHead eyebrow="SUPERADMIN / OVERSIGHT" title={emph('Tournaments (read-only)')} sub="Every tournament on the platform. Entries are reviewed by each academy's own staff, not here."/>
 {!tournaments.length?<div className="ap-empty"><h3>No tournaments yet</h3></div>:<div className="ap-tiles">{tournaments.map(t=><article className="ap-tile" key={t.id}><span className={statusChip(t.status)}>{t.status}</span><h3>{t.name}</h3><p>{t.academy_name}</p><dl><div><dt>Sport</dt><dd>{t.sport}</dd></div><div><dt>Start date</dt><dd>{t.starts_on?.slice(0,10)||'Not set'}</dd></div></dl></article>)}</div>}</>}
 {view==='users'&&<><ConsoleHead eyebrow="SUPERADMIN / ACCOUNTS" title={emph('Users & roles')} sub="Every account on the platform. Superadmin accounts are managed directly, never from this list."/>
 <form className="console-filters" onSubmit={e=>{e.preventDefault();const v=formValues(e);setRoleFilter(String(v.role||''));setAcademyFilter(String(v.academy_id||''));setQuery(String(v.q||''))}}><KitFormSelect label="Role" name="role" defaultValue={roleFilter} options={[{value:'',label:'All roles'},...['academy_admin','organizer','family','player','parent'].map(r=>({value:r,label:r.replace('_',' ')}))]}/><KitFormSelect label="Academy" name="academy_id" defaultValue={academyFilter} options={[{value:'',label:'All academies'},...academies.map(a=>({value:a.id,label:a.name}))]}/><input name="q" placeholder="Search name or email" defaultValue={query} maxLength={120}/><button className="live-secondary" disabled={busy}>Filter</button></form>
 <div className="ap-tiles console-user-list">{users.map(u=><article className="ap-tile" key={u.id}><span className={'ui-chip '+(u.active?'green':'red')}>{u.active?'Active':'Disabled'}</span><h3>{u.display_name}</h3><p>{u.email}</p><b>{u.role.replace('_',' ')}</b><p>{u.academy_name||(u.role==='player'?'Independent profile':u.role==='organizer'?'Independent organizer':'Platform account')}</p>{u.role==='organizer'&&<p className="live-muted">{u.organizer_plan_id?`Plan ${u.organizer_plan_id} · ${u.organizer_plan_status} · ${u.organizer_credits} credits left`:'No plan yet'}</p>}{u.id!==user.id&&u.role!=='superadmin'&&<div className="live-record-actions"><button className="live-secondary" disabled={busy} onClick={()=>{if(window.confirm(`${u.active?'Disable':'Enable'} access for ${u.display_name}? Disabled accounts lose all sessions immediately.`))void run(async()=>{await api('/console/users/'+u.id,'PATCH',{active:!u.active});await load();setNotice('Access updated.')})}}>{u.active?'Disable access':'Enable access'}</button>{u.role==='organizer'&&<button className="live-secondary" onClick={()=>setPlanEdit(planEdit===u.id?null:u.id)}>{planEdit===u.id?'Close plan':'Manage plan'}</button>}</div>}{u.role==='organizer'&&planEdit===u.id&&<form onSubmit={e=>{e.preventDefault();const v=formValues(e);void run(async()=>{await api('/console/organizers/'+u.id+'/subscription','PUT',{plan_id:v.plan_id,status:v.status,});setPlanEdit(null);await load();setNotice('Organizer plan saved.')})}}><KitFormSelect label="Plan" name="plan_id" defaultValue={u.organizer_plan_id||'free'} options={plans.filter(p=>p.active).map(p=>({value:p.id,label:p.name+' · ₹'+p.monthly_price_inr+'/mo'}))}/><KitFormSelect label="Status" name="status" defaultValue={u.organizer_plan_status||'trial'} options={['trial','active','past_due','cancelled']}/><button className="button primary" disabled={busy}>Save plan</button></form>}</article>)}</div></>}
 {view==='account'&&<><ConsoleHead eyebrow="SUPERADMIN / ACCOUNT" title={emph('My account')} sub="Your own password and access. Nothing here changes an academy."/><section className="live-form-card live-wide-form"><h2>Change password</h2><p>{user.email} · Superadmin</p><form onSubmit={e=>{e.preventDefault();const v=formValues(e);void run(async()=>{await api('/password','POST',v);await signOut();})}}><label>Current password<input type="password" name="current_password" autoComplete="current-password" required maxLength={128}/></label><label>New password<input type="password" name="new_password" autoComplete="new-password" minLength={12} maxLength={128} required/></label><button className="button primary" disabled={busy}>Change password</button></form></section></>}
 </section></AppShell>}
