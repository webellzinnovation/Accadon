import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';

/* Demo-only role picker: one tap signs you in as that role's seeded demo account.
   Five roles, one account each, no account list and no emails on the wire, so
   there is nothing here to enumerate and no way to reach a real account. The
   routes behind it exist only when the server runs with ACCADON_TEST_SIGNIN=1
   and is not production, so a published server has no such path at all. */

type Role={role:string;label:string;available:boolean;display_name:string|null;academy_name:string|null};

/* What each role can reach once signed in, so the person checking knows what
   they are about to see before they tap. */
const CAN:Record<string,string>={
 academy_admin:'Academy players, batches, plans, money, tournaments and the website',
 club_admin:'The second academy: its players, batches, plans and website',
 organizer:'Their own events, entries, draws and scoring',
 umpire:'The fixtures waiting at their table, and entering results',
 coach:'Their training batches and the players in them, names only',
 player:'Their own record, entries, draws and results',
 parent:'Their children, entries and academy requests',
 family:'Their academy\'s events as a family account'};

/* Where each role lands after the tap: the page that shows what they can do. */
const HOME:Record<string,string>={
 academy_admin:'academy/dashboard',club_admin:'academy/dashboard',organizer:'app',umpire:'app',coach:'academy/players',player:'academy/players',parent:'academy/players',family:'academy/dashboard'};

export function SignInAs(){
 const [roles,setRoles]=useState<Role[]|null>(null);
 const [error,setError]=useState(''),[busy,setBusy]=useState('');

 async function signIn(r:Role){
  setBusy(r.role);setError('');
  try{
   await api('/test/signin-role','POST',{role:r.role});
   window.location.assign(import.meta.env.BASE_URL+(HOME[r.role]||''));
  }catch(e){setError((e as Error).message);setBusy('')}
 }
 async function signOut(){await api('/logout','POST',{}).catch(()=>undefined);window.location.reload()}

 useEffect(()=>{void (async()=>{try{setRoles((await api('/test/roles') as {roles:Role[]}).roles)}catch(e){setError((e as Error).message)}})()},[]);

 if(error&&!roles)return <main className="simple-page"><div className="eyebrow">DEMO ONLY</div><h1>Role sign-in<br/><em>is not available here.</em></h1>
  <p>This page exists only on a demo server started with <code>ACCADON_TEST_SIGNIN=1</code>. On any published build the route behind it does not exist.</p></main>;
 if(!roles)return <main className="simple-page"><p role="status">Reading the demo roles…</p></main>;

 const ready=roles.filter(r=>r.available);

 return <main className="simple-page signin-as">
  <div className="eyebrow">DEMO ONLY · SEEDED ACCOUNTS</div>
  <h1>Step into<br/><em>a role.</em></h1>
  <p className="signin-as-intro">One tap signs you in as that role's seeded demo account, for real, so whatever you create as one role the next one sees. There is one demo account per role and no account list: nothing here can reach a real person's account.</p>
  <div className="signin-as-actions"><button type="button" className="live-secondary" onClick={()=>void signOut()}>Sign out of this account</button></div>
  {error?<p className="live-error" role="alert">{error}</p>:null}
  <section className="signin-as-group">
   <h2>Roles<span>{ready.length}</span></h2>
   <ul>{roles.map(r=><li key={r.role}>
    <button type="button" className="signin-as-card" disabled={!r.available||busy===r.role} onClick={()=>void signIn(r)}>
     <b>{r.label}</b>
     {r.available?<small>{r.display_name}{r.academy_name?' · '+r.academy_name:''}</small>:<small>No demo account seeded for this role</small>}
     <small className="signin-as-can">{CAN[r.role]||''}</small>
     <span>{busy===r.role?'Signing in…':r.available?'Sign in as '+r.label.toLowerCase()+' →':'Not available'}</span>
    </button>
   </li>)}</ul>
  </section>
 </main>;
}
