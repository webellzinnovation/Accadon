import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';
import {DrawPanel} from './DrawPanel';
import {KitIcon} from './KitIcon';
import {dateLabel} from './format-date';

type T={id:string;name:string;sport:string;format:string;status:string;venue:string;starts_on:string|null;ends_on?:string|null;registration_opens?:string|null;registration_closes?:string|null;description?:string;series_id?:string|null;academy_id:string|null;academy_name:string;entry_fee_paise?:number;entry_scope?:'open'|'club'};
type Cat={id:string;label:string;event_type:string;kind?:string;fee_paise:number;max_entries:number|null;entries?:number;format?:string|null;prizes?:{position:string;kind:string;amount_paise:number|null;note:string|null}[]};
type Entry={id:string;tournament_id:string;status:string;player_name:string;participant_name?:string;category_id:string|null;seed:number|null;created_at:string};
type Prize={position:string;kind:string;amount_paise:number|null;note:string|null};

const fmt=(f:string)=>f.replaceAll('_',' ');
const inr=(p:number)=>'₹'+(p/100).toLocaleString('en-IN');
const statusChip=(s:string)=>'ui-chip '+(s==='published'?'green':s==='draft'?'amber':s==='cancelled'?'red':'amber');
const prizeText=(p:Prize)=>p.kind==='cash'?inr(p.amount_paise||0):p.kind==='cup'?'Cup / trophy':p.kind==='medal'?'Medal':p.note||'Prize';
const POSITION:Record<string,string>={winner:'Winner',runner_up:'Runner-up',semi_finalist:'Semi-finalist',quarter_finalist:'Quarter-finalist',participation:'Participation',other:'Prize'};

export function TournamentPage({t,role,onBack,onEdit,onDelete}:{t:T;role:string;onBack:()=>void;onEdit:()=>void;onDelete:()=>void}){
 const [tab,setTab]=useState('overview');
 const [cats,setCats]=useState<Cat[]>([]),[prizes,setPrizes]=useState<Prize[]>([]);
 const [entries,setEntries]=useState<Entry[]>([]);
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[copied,setCopied]=useState(false);
 const canManage=['academy_admin','organizer','superadmin'].includes(role);
 const publicHref=`${import.meta.env.BASE_URL}#/t/${t.id}`;
 async function run(fn:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await fn()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function load(){
  const [c,e]=await Promise.all([api('/tournaments/'+t.id+'/categories') as Promise<{categories:Cat[];tournament_prizes:Prize[]}>,api('/entries') as Promise<{entries:Entry[]}>]);
  setCats(c.categories);setPrizes(c.tournament_prizes||[]);setEntries(e.entries.filter(x=>x.tournament_id===t.id));
 }
 useEffect(()=>{window.scrollTo(0,0);void run(load)},[t.id]);
 const accepted=entries.filter(e=>e.status==='accepted'),pending=entries.filter(e=>e.status==='submitted'),rejected=entries.filter(e=>e.status==='rejected'||e.status==='withdrawn');
 const catName=(id:string|null)=>cats.find(c=>c.id===id)?.label||'Category not set';
 const entryFee=t.entry_fee_paise?inr(t.entry_fee_paise):'Free entry';
 const tabs=[['overview','Overview'],['entries','Entries'],['draw','Draw & results']] as const;
 return <div className="tour-page">
  <nav className="tour-page-crumbs" aria-label="Breadcrumb"><button type="button" onClick={onBack}>← All tournaments</button><span>/</span><b>{t.name}</b></nav>
  <header className="tour-page-hero">
   <div className="tour-page-hero-main">
    <div className="tour-page-chips"><span className={statusChip(t.status)}>{t.status}</span><span className="ui-chip">{t.entry_scope==='club'?'Club event':'Open event'}</span><span className="ui-chip">{t.sport.replaceAll('_',' ')}</span><span className="ui-chip">{fmt(t.format)}</span></div>
    <h1>{t.name}</h1>
    <p className="tour-page-org">Organised by {t.academy_name}</p>
    <dl className="tour-page-facts">
     <div><dt>Dates</dt><dd>{t.starts_on?dateLabel(t.starts_on):'Start date not set'}{t.ends_on?` – ${dateLabel(t.ends_on)}`:''}</dd></div>
     <div><dt>Venue</dt><dd>{t.venue||'Venue not set'}</dd></div>
     <div><dt>Entry fee</dt><dd>{entryFee}</dd></div>
     <div><dt>Categories</dt><dd>{cats.length}</dd></div>
    </dl>
   </div>
   <div className="tour-page-hero-stats">
    <div><small>Entries</small><strong>{entries.length}</strong><span>{accepted.length} accepted · {pending.length} waiting</span></div>
    <div><small>Registration</small><strong>{t.status==='published'?'Open':'Closed'}</strong><span>{t.registration_closes?`Closes ${dateLabel(t.registration_closes)}`:'No closing date set'}</span></div>
   </div>
  </header>
  {canManage&&<div className="tour-page-actions">
   <button className="button primary" onClick={()=>setTab('draw')}>Draw & scoring <KitIcon name="arrow"/></button>
   <button className="live-secondary" disabled={busy} onClick={onEdit}>Edit details</button>
   {t.status==='published'&&<a className="live-secondary" href={publicHref} target="_blank" rel="noreferrer">Public page ↗</a>}
   <button className="live-secondary" onClick={()=>{void navigator.clipboard?.writeText(`${location.origin}${publicHref}`);setCopied(true);setTimeout(()=>setCopied(false),1600)}}>{copied?'Link copied':'Copy public link'}</button>
   {t.status==='draft'&&<button className="live-danger" disabled={busy} onClick={onDelete}>Delete draft</button>}
  </div>}
  {error&&<p className="live-error" role="alert">{error}</p>}{notice&&<p className="live-notice" role="status">{notice}</p>}
  <div className="tour-page-tabs" role="tablist" aria-label="Tournament sections">{tabs.map(([id,label])=><button key={id} role="tab" aria-selected={tab===id} onClick={()=>setTab(id)}>{label}{id==='entries'&&entries.length?` (${entries.length})`:''}</button>)}</div>
  {tab==='overview'&&<div className="tour-page-grid">
   <section className="tour-page-card"><h2>About this tournament</h2>{t.description?<p>{t.description}</p>:<p className="live-muted">No description added yet. Add one from Edit details so players know the format, rules and what to bring.</p>}
    <h3>Categories</h3>
    {!cats.length?<p className="live-muted">No categories yet. Add categories from Edit details before players can enter.</p>:<div className="tour-page-table"><table><thead><tr><th>Category</th><th>Event</th><th>Format</th><th>Entries</th><th>Fee</th></tr></thead><tbody>{cats.map(c=><tr key={c.id}><th>{c.label}</th><td>{c.event_type}{c.kind?` · ${c.kind}`:''}</td><td>{c.format?fmt(c.format):fmt(t.format)}</td><td>{c.entries||0}{c.max_entries?` / ${c.max_entries}`:''}</td><td>{c.fee_paise?inr(c.fee_paise):'Free'}</td></tr>)}</tbody></table></div>}
   </section>
   <aside className="tour-page-card"><h2>Prizes</h2>{!prizes.length&&!cats.some(c=>c.prizes?.length)?<p className="live-muted">No prizes listed yet.</p>:<ul className="tour-page-prizes">{prizes.map((p,i)=><li key={i}><b>{POSITION[p.position]||p.position}</b><span>{prizeText(p)}</span></li>)}{cats.flatMap(c=>(c.prizes||[]).map((p,i)=><li key={c.id+i}><b>{c.label} · {POSITION[p.position]||p.position}</b><span>{prizeText(p)}</span></li>))}</ul>}
    <h2>Organiser</h2><p className="tour-page-org-block">{t.academy_name}</p>
    <h2>Registration</h2><p className="live-muted">{t.registration_opens?`Opens ${dateLabel(t.registration_opens)}. `:''}{t.registration_closes?`Closes ${dateLabel(t.registration_closes)}.`:'No closing date set.'}</p>
   </aside>
  </div>}
  {tab==='entries'&&<section className="tour-page-card"><div className="tour-page-card-head"><h2>Entries</h2><span className="tour-page-counts">{accepted.length} accepted · {pending.length} waiting · {rejected.length} not playing</span></div>
   {!entries.length?<p className="live-muted">No entries yet. When a player enters, their name and status appear here.</p>:
   <div className="tour-page-table"><table><thead><tr><th>Player</th><th>Category</th><th>Entered</th><th>Status</th>{canManage&&pending.length>0&&<th>Decision</th>}</tr></thead><tbody>{entries.map(e=><tr key={e.id}><th>{e.participant_name||e.player_name}{e.seed?<small>Seed {e.seed}</small>:null}</th><td>{catName(e.category_id)}</td><td>{dateLabel(e.created_at)}</td><td><span className={'ui-chip '+(e.status==='accepted'?'green':e.status==='submitted'?'amber':'red')}>{e.status}</span></td>{canManage&&pending.length>0&&<td className="tour-page-decide">{e.status==='submitted'&&<><button className="live-secondary" disabled={busy} onClick={()=>void run(async()=>{await api('/entries/'+e.id,'PATCH',{status:'rejected'});await load();setNotice('Entry declined.')})}>Decline</button><button className="button primary" disabled={busy} onClick={()=>void run(async()=>{await api('/entries/'+e.id,'PATCH',{status:'accepted'});await load();setNotice('Entry accepted.')})}>Accept</button></>}</td>}</tr>)}</tbody></table></div>}
  </section>}
  {tab==='draw'&&<section className="tour-page-card tour-page-draw"><DrawPanel tournamentId={t.id} tournamentName={t.name} format={t.format} canManage={canManage}/></section>}
 </div>;
}
