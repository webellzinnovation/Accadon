import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';

/* Demo-only: the shared login page gets one button per role, and each button
   fills that role's seeded demo account and signs in for real. This file is
   reached only through the '#demo-logins' alias in vite.config.ts, which points
   at DemoLoginsOff.tsx unless the build ran with ACCADON_TEST_SIGNIN=1, so a
   production bundle contains a stub that renders nothing and none of this code.
   The routes it calls are registered only on a non-production server started
   with the same flag, so a published build has neither the buttons nor a route
   to call. Five roles only: the superadmin page has its own sign-in and gets
   nothing here, and neither does the organiser, who signs in on the partner
   page. No address is ever sent to the browser; the server finds each account
   by role on the reserved demo domain. */
const SHARED_DEMO_ROLES=['academy_admin','club_admin','coach','parent','player','organizer','club_organiser','umpire'];
type DemoRole={role:string;label:string;available:boolean;display_name:string|null};

export function DemoLogins({onDone,onError}:{onDone:()=>Promise<void>|void;onError:(m:string)=>void}){
 const [roles,setRoles]=useState<DemoRole[]|null>(null);
 const [busy,setBusy]=useState('');
 useEffect(()=>{void (async()=>{try{setRoles((await api('/test/roles') as {roles:DemoRole[]}).roles)}catch{setRoles([])}})()},[]);
 const shown=(roles||[]).filter(r=>SHARED_DEMO_ROLES.includes(r.role)).sort((a,b)=>SHARED_DEMO_ROLES.indexOf(a.role)-SHARED_DEMO_ROLES.indexOf(b.role));
 if(!shown.length)return null;
 const signIn=async(role:string)=>{setBusy(role);try{await api('/test/signin-role','POST',{role});await onDone()}catch(e){onError((e as Error).message)}finally{setBusy('')}};
 return <div className="demo-logins">
  <p className="demo-logins-head"><b>Demo only.</b> One tap fills that role's demo login and signs in.</p>
  <div className="demo-logins-grid">{shown.map(r=><button key={r.role} type="button" className="live-secondary demo-login" disabled={!r.available||!!busy} onClick={()=>void signIn(r.role)}>{busy===r.role?'Signing in…':r.label}</button>)}</div>
 </div>;
}
