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
const PAGE_ROLES:Record<string,string[]>={
 workspace:['coach','parent','player','umpire'],
 partner:['academy_admin','club_admin','organizer','club_organiser']
};
type DemoRole={role:string;label:string;available:boolean;display_name:string|null;email:string;password:string|null};

export function DemoLogins({portal,onDone,onError}:{portal:'workspace'|'partner';onDone:()=>Promise<void>|void;onError:(m:string)=>void}){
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
 const want=PAGE_ROLES[portal]||[];
 const shown=(roles||[]).filter(r=>want.includes(r.role)).sort((a,b)=>want.indexOf(a.role)-want.indexOf(b.role));
 if(!open||!shown.length)return null;
 const signIn=async(r:DemoRole)=>{
  setBusy(r.role);
  try{
   const form=document.querySelector<HTMLFormElement>('.live-form-card form');
   if(r.password&&form){
    const e=form.querySelector<HTMLInputElement>('input[name=email]');
    const p=form.querySelector<HTMLInputElement>('input[name=password]');
    if(e&&p){
     const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')?.set;
     set?.call(e,r.email);e.dispatchEvent(new Event('input',{bubbles:true}));
     set?.call(p,r.password);p.dispatchEvent(new Event('input',{bubbles:true}));
     form.requestSubmit();
     await onDone();
     return;
    }
   }
   await api('/test/signin-role','POST',{email:r.email,role:r.role});
   await onDone();
  }catch(e){onError((e as Error).message)}finally{setBusy('')}
 };
 return <div className="demo-logins">
  <p className="demo-logins-head"><b>Demo accounts.</b> Tap a row to fill the form and sign in, or type the details shown.</p>
  <ul className="demo-login-list">{shown.map(r=><li key={r.role}>
   <button type="button" className="demo-login-row" disabled={!r.available||!!busy} onClick={()=>void signIn(r)}>
    <span className="demo-login-role">{r.label}</span>
    <span className="demo-login-cred"><b>{r.email}</b><i>{r.password||'password not published'}</i></span>
    <span className="demo-login-go">{busy===r.role?'Signing in…':'Sign in ↗'}</span>
   </button>
  </li>)}</ul>
 </div>;
}
