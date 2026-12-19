import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';
import {TournamentWorkspace} from './TournamentWorkspace';
import {KitIcon} from './KitIcon';
import {dateLabel} from './format-date';
import {Count,usePopOnChange} from './kit/Motion';

type T={id:string;name:string;sport:string;format:string;status:string;venue:string;city?:string;state?:string;venue_latitude?:number|null;venue_longitude?:number|null;venue_address?:string;starts_on:string|null;ends_on?:string|null;registration_opens?:string|null;registration_closes?:string|null;description?:string;series_id?:string|null;academy_id:string|null;academy_name:string;entry_fee_paise?:number;entry_scope?:'open'|'club'};
type Cat={id:string;label:string;event_type:string;kind?:string;fee_paise:number;max_entries:number|null;entries?:number;format?:string|null;prizes?:{position:string;kind:string;amount_paise:number|null;note:string|null}[]};
type Entry={id:string;tournament_id:string;status:string;player_name:string;participant_name?:string;category_id:string|null;seed:number|null;created_at:string};
type Prize={position:string;kind:string;amount_paise:number|null;note:string|null};

const fmt=(f:string)=>f.replaceAll('_',' ');
const inr=(p:number)=>'₹'+(p/100).toLocaleString('en-IN');
const statusChip=(s:string)=>'ui-chip '+(s==='published'?'green':s==='draft'?'amber':s==='cancelled'?'red':'amber');
const prizeText=(p:Prize)=>p.kind==='cash'?inr(p.amount_paise||0):p.kind==='cup'?'Cup / trophy':p.kind==='medal'?'Medal':p.note||'Prize';
/** A plain https link, so the phone decides: Apple Maps on iOS, Google Maps elsewhere. No key, no billing. */
function mapsHref(lat:number,lng:number,label:string){
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);
 return ios?`https://maps.apple.com/?ll=${lat},${lng}&q=${encodeURIComponent(label)}`:`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}
/* the event's own status marks a real change: publishing or cancelling it pops */
function TourStatusChip({status}:{status:string}){
 const pop=usePopOnChange(status);
 return <span className={statusChip(status)+(pop?' is-pop':'')}>{status}</span>;
}
const POSITION:Record<string,string>={winner:'Winner',runner_up:'Runner-up',semi_finalist:'Semi-finalist',quarter_finalist:'Quarter-finalist',participation:'Participation',other:'Prize'};

export function TournamentPage({t,role,onBack,onEdit,onDelete,refreshKey=0}:{t:T;role:string;onBack:()=>void;onEdit:()=>void;onDelete:()=>void;refreshKey?:number}){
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
 /* the page keeps its own copy of the entries, so the workspace refresh has to reach it:
   refreshKey changes when the person presses Refresh, and the list reloads with it. */
 useEffect(()=>{window.scrollTo(0,0);void run(load)},[t.id,refreshKey]);
 const accepted=entries.filter(e=>e.status==='accepted'),pending=entries.filter(e=>e.status==='submitted'),rejected=entries.filter(e=>e.status==='rejected'||e.status==='withdrawn');
 const catName=(id:string|null)=>cats.find(c=>c.id===id)?.label||'Category not set';
 const entryFee=t.entry_fee_paise?inr(t.entry_fee_paise):'Free entry';
 return <div className="tour-page">
  <nav className="tour-page-crumbs" aria-label="Breadcrumb"><button type="button" onClick={onBack}>← All tournaments</button><span>/</span><b>{t.name}</b></nav>
  <header className="tour-page-hero">
   <div className="tour-page-hero-main">
    <p className="tph-status"><TourStatusChip status={t.status}/></p>
    <h1>{t.name}</h1>
    <p className="tour-page-org">Organised by {t.academy_name}</p>
    <p className="tour-ws-meta"><span>{t.sport.replaceAll('_',' ')}</span><span>{fmt(t.format)}</span>{t.entry_scope==='club'?<span>Club event</span>:null}</p>
    <dl className="tour-ws-facts">
     <div><dt>Dates</dt><dd>{t.starts_on?dateLabel(t.starts_on):'Start date not set'}{t.ends_on?` – ${dateLabel(t.ends_on)}`:''}</dd></div>
     <div><dt>Venue</dt><dd>{t.venue||'Venue not set'}{t.city||t.state?<small className="tour-ws-place">{[t.city,t.state].filter(Boolean).join(', ')}</small>:null}</dd></div>
     <div><dt>Entry fee</dt><dd>{entryFee}</dd></div>
     <div><dt>Categories</dt><dd>{cats.length}</dd></div>
    </dl>
   </div>
   <div className="tph-figure">
    <p className="tour-ws-hero"><strong><Count value={entries.length}/></strong><small>{entries.length===1?'entry':'entries'}</small></p>
    <dl className="tour-ws-facts">
     <div><dt>Accepted</dt><dd>{accepted.length}</dd></div>
     <div><dt>Waiting</dt><dd>{pending.length}</dd></div>
    </dl>
    <p className="tph-reg"><i aria-hidden="true"/><span>{t.status==='published'?'Registration open':'Registration closed'}</span></p>
    <p className="tph-reg-note">{t.registration_closes?`Closes ${dateLabel(t.registration_closes)}`:'No closing date set'}</p>
   </div>
  </header>
  {(t.venue_latitude!=null&&t.venue_longitude!=null)&&<section className="tour-venue" aria-label="Venue on the map">
   <div className="tour-venue-head"><b>{t.venue||'Venue'}</b><span>{t.venue_address||[t.city,t.state].filter(Boolean).join(', ')}</span></div>
   <iframe title={'Map of '+(t.venue||'the venue')} className="tour-venue-map" loading="lazy" referrerPolicy="no-referrer-when-downgrade"
    src={`https://www.openstreetmap.org/export/embed.html?bbox=${(t.venue_longitude-0.006).toFixed(4)},${(t.venue_latitude-0.004).toFixed(4)},${(t.venue_longitude+0.006).toFixed(4)},${(t.venue_latitude+0.004).toFixed(4)}&layer=mapnik&marker=${t.venue_latitude},${t.venue_longitude}`}/>
   <a className="live-secondary tour-venue-open" href={mapsHref(t.venue_latitude,t.venue_longitude,t.venue||'Venue')} target="_blank" rel="noreferrer">Open the route in maps ↗</a>
   <p className="tour-venue-note">Opens in the phone's own maps app - Apple Maps on an iPhone, Google Maps on Android - or in the browser on a computer. No account or key needed.</p>
  </section>}
  {canManage&&<div className="tour-page-actions">
   <button className="live-secondary" disabled={busy} onClick={onEdit}>Edit details</button>
   {t.status==='published'&&<a className="live-secondary" href={publicHref} target="_blank" rel="noreferrer">Public page ↗</a>}
   <button className="live-secondary" onClick={()=>{void navigator.clipboard?.writeText(`${location.origin}${publicHref}`);setCopied(true);setTimeout(()=>setCopied(false),1600)}}>{copied?'Link copied':'Copy public link'}</button>
   {t.status==='draft'&&<button className="live-danger" disabled={busy} onClick={onDelete}>Delete draft</button>}
  </div>}
  {error&&<p className="live-error" role="alert">{error}</p>}{notice&&<p className="live-notice" role="status">{notice}</p>}
  <TournamentWorkspace t={t} role={role} cats={cats} entries={entries} prizes={prizes} canManage={canManage} onEdit={onEdit} reload={load}/>
 </div>;
}
