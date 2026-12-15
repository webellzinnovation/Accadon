import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';

/* Test-only picker: every account on this database, one click to sign in as that
   person for real. Not a view-as: the session is theirs, with their rights, so
   what one account creates the next one sees. The route behind it exists only
   when the server runs with ACCADON_TEST_SIGNIN=1 and is not production. */

type Account={id:string;display_name:string;email:string;role:string;academy_name:string|null;approval_status?:string|null;plan?:string|null;staff:{staff_role:string;court_name:string|null;tournament_name:string}[]};
type Group={role:string;accounts:Account[]};

const LABEL:Record<string,string>={
 academy_admin:'Academy admin',organizer:'Tournament organiser',coach:'Coach',assistant_coach:'Assistant coach',
 player:'Player',parent:'Parent',family:'Family',superadmin:'Platform admin'};
/* One line per role: what this account can reach once signed in, so the person
   checking knows what they are about to see before they tap. */
const CAN:Record<string,string>={
 academy_admin:'Academy events, entries, staff, money, website',
 organizer:'Events they own, their entries and draws',
 coach:'Their training batches and the players in them',
 assistant_coach:'The batches they help coach',
 player:'Their entries, draws, results and umpiring desk',
 parent:'Their children, entries and academy requests',
 family:'Their academy\'s events as a family account',
 superadmin:'Every academy and the platform console'};
const PLAN:Record<string,string>={free:'Free plan',starter:'Starter plan',developing:'Developing plan',professional:'Professional plan'};
/* The reach line comes from what the account actually holds, not from its role
   group: a staff row on an event is a real right, so it is named first. */
const staffReach=(s:{staff_role:string;court_name:string|null;tournament_name:string})=>s.staff_role==='umpire'
 ?`${s.court_name||'Their table'} fixtures and score entry`
 :`Co-organises ${s.tournament_name}: entries, draw, schedule, scores`;
const reach=(a:Account)=>a.staff.length?a.staff.map(staffReach).join(' · '):CAN[a.role]||'';
const note=(a:Account)=>[a.staff.length?CAN[a.role]||'':'',a.approval_status==='pending'?'Waiting for platform approval':a.plan?PLAN[a.plan]||a.plan:''].filter(Boolean).join(' · ');
const HOME:Record<string,string>={
 academy_admin:'partner',organizer:'partner',superadmin:'superadmin',coach:'live-preview',assistant_coach:'live-preview',
 player:'live-preview',parent:'live-preview',family:'live-preview'};

export function SignInAs(){
 const [groups,setGroups]=useState<Group[]|null>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState('');

 async function signIn(a:Account){
  setBusy(a.email);setError('');
  try{
   await api('/test/signin','POST',{email:a.email});
   window.location.assign(import.meta.env.BASE_URL+HOME[a.role]);
  }catch(e){setError((e as Error).message);setBusy('')}
 }
 async function signOut(){await api('/logout','POST',{}).catch(()=>undefined);window.location.reload()}

 useEffect(()=>{void (async()=>{try{setGroups((await api('/test/accounts') as {roles:Group[]}).roles)}catch(e){setError((e as Error).message)}})()},[]);

 if(error&&!groups)return <main className="simple-page"><div className="eyebrow">TEST ONLY</div><h1>Sign in as<br/><em>is not available here.</em></h1>
  <p>This page exists only on a test server started with <code>ACCADON_TEST_SIGNIN=1</code>. On any production build the route behind it does not exist.</p></main>;
 if(!groups)return <main className="simple-page"><p role="status">Reading the accounts…</p></main>;

 return <main className="simple-page signin-as">
  <div className="eyebrow">TEST ONLY · SAME DATABASE</div>
  <h1>Sign in as<br/><em>anyone.</em></h1>
  <p className="signin-as-intro">Every account on this database, grouped by role. A click signs you in as that person for real, with their rights and their pages, so whatever you create as one account the next one sees. Sign out to come back here.</p>
  <div className="signin-as-actions"><button type="button" className="live-secondary" onClick={()=>void signOut()}>Sign out of this account</button></div>
  {error?<p className="live-error" role="alert">{error}</p>:null}
  {groups.map(g=><section key={g.role} className="signin-as-group">
   <h2>{LABEL[g.role]||g.role}<span>{g.accounts.length}</span></h2>
   <ul>{g.accounts.map(a=><li key={a.id}>
    <button type="button" className="signin-as-card" disabled={busy===a.email} onClick={()=>void signIn(a)}>
     <b>{a.display_name}</b>
     <small>{a.email}</small>
     {a.academy_name?<small>{a.academy_name}</small>:null}
     {a.staff.length?<small className="signin-as-staff">{a.staff.map(s=>`${s.staff_role==='umpire'?'Umpire':'Co-organiser'} · ${s.court_name||s.tournament_name}`).join(' · ')}</small>:null}
     <small className="signin-as-can">{reach(a)}</small>
     {note(a)?<small className="signin-as-note">{note(a)}</small>:null}
     <span>{busy===a.email?'Signing in…':'Sign in →'}</span>
    </button>
   </li>)}</ul>
  </section>)}
 </main>;
}
