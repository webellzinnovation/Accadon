import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';

/* Demo-only: the shared login page lists the seeded demo accounts that this
   door admits, with the address and password in the open so they can be read
   and typed by hand, and one tap on a row fills both fields and signs in
   through the ordinary login route. Reached only through the '#demo-logins'
   alias in vite.config.ts, which points at DemoLoginsOff.tsx unless the build
   ran with the demo flag, so a build without it renders nothing and contains
   none of this code. The password is supplied by the deployment environment,
   never by this repository: the server sends it only for the five listed demo
   addresses. With no password configured the row shows the address and says
   the password is not published, instead of inventing one. */
const GROUPS:[string,string[]][]=[['Player / Parent',['player','parent']],['Tournament',['organizer','umpire']],['Academy',['academy_admin','coach','assistant_coach','custom']],['Super Admin',['superadmin']]];
const PAGE_ROLES:Record<string,string[]>={all:GROUPS.flatMap(g=>g[1])};
const ROLE_DOOR:Record<string,string>={player:'player',parent:'parent',organizer:'organiser',umpire:'umpire',academy_admin:'academy',coach:'coach',assistant_coach:'assistant',custom:'staff',superadmin:'superadmin'};
const ROLE_USE:Record<string,string>={
 superadmin:'Platform console, academies and plans',
 academy_admin:'Academy players, batches, fees and tournaments',
 organizer:'Create tournaments, draws, scoring and results',
 coach:'Batches, assessments and player progress',
 assistant_coach:'Batches and assessments, limited scope',
 custom:'Custom staff role with chosen features',
 umpire:'Umpiring page and fixture scoring',
 parent:'Children, entries, progress and reminders',
 player:'Entries, matches, results and history'
};
type DemoRole={role:string;label:string;available:boolean;display_name:string|null;email:string};

export function DemoLogins({portal,onDone,onError}:{portal:string;onDone:()=>Promise<void>|void;onError:(m:string)=>void}){
 const [roles,setRoles]=useState<DemoRole[]|null>(null);
 const [open,setOpen]=useState(false);
 const [busy,setBusy]=useState('');
 /* The deployment decides whether this door exists at all: /auth/config reports
    demo_panel, and with it off the panel renders nothing and the server has no
    demo routes to call either. */
 useEffect(()=>{void (async()=>{try{
  const cfg=await api('/auth/config') as {demo_panel?:boolean};
  if(!cfg.demo_panel){setRoles([]);return}
  setOpen(true);
  setRoles((await api('/test/roles') as {roles:DemoRole[]}).roles);
 }catch{setRoles([])}})()},[]);
 const want=portal==='superadmin'?['superadmin']:PAGE_ROLES.all.filter(r=>r!=='superadmin');
 const shown=(roles||[]).filter(r=>want.includes(r.role)).sort((a,b)=>want.indexOf(a.role)-want.indexOf(b.role));
 if(!open||!shown.length)return null;
 const signIn=async(r:DemoRole)=>{
  setBusy(r.role);
  try{
   await api('/test/signin-role','POST',{email:r.email,role:r.role});try{sessionStorage.setItem('accadon-demo-door',ROLE_DOOR[r.role]||portal)}catch{}
   await onDone();
  }catch(e){onError((e as Error).message)}finally{setBusy('')}
 };
 return <div className="demo-logins">
  <p className="demo-logins-head"><b>Individual demo logins.</b> One tap signs you in as that user type. Grouped, not mixed.</p>
  {GROUPS.filter(([group])=>portal==='superadmin'?group==='Super Admin':group!=='Super Admin').map(([group,keys])=>{const rows=shown.filter(r=>keys.includes(r.role));if(!rows.length)return null;const focus=rows.some(r=>ROLE_DOOR[r.role]===portal);return <section key={group} className={'demo-login-group'+(focus?' is-focus':'')} aria-label={group+' demo logins'}><h3>{group}</h3><ul className="demo-login-list">{rows.map((r,i)=><li key={r.role} style={{animationDelay:(i*45)+'ms'}}><button type="button" className="demo-login-row" disabled={!r.available||!!busy} onClick={()=>void signIn(r)}><span className="demo-login-role">Demo · {r.label}</span><span className="demo-login-cred"><b>{ROLE_USE[r.role]||r.email}</b>{!r.available&&<i>Demo account not seeded yet</i>}</span><span className="demo-login-go">{busy===r.role?'Signing in…':'Sign in'}</span></button></li>)}</ul></section>})}
 </div>;
}
