import {useEffect,useState} from 'react';
import {api} from './LiveWorkspace';

/* Superadmin recovery. The recovery code lives only in the server environment:
   this form posts it, the server compares it in constant time and sets the new
   password. Nothing is emailed, no link is generated, and the code never comes
   back in a response. The control renders only when the server says a code is
   configured, so a build with no code shows nothing rather than a dead link. */
export function RecoveryForm(){
 const [configured,setConfigured]=useState<boolean|null>(null);
 const [open,setOpen]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[done,setDone]=useState('');

 useEffect(()=>{let on=true;api('/auth/config').then(r=>{if(on)setConfigured(!!(r as {recovery?:boolean}).recovery)}).catch(()=>{if(on)setConfigured(false)});return()=>{on=false}},[]);

 if(configured!==true)return null;
 if(done)return <p className="live-success" role="status">{done}</p>;
 if(!open)return <button type="button" className="live-secondary recovery-open" onClick={()=>setOpen(true)}>Forgot password</button>;

 return <form className="recovery-form" onSubmit={e=>{e.preventDefault();const v=new FormData(e.currentTarget);
  const email=String(v.get('email')||''),code=String(v.get('code')||''),pw=String(v.get('new_password')||'');
  setBusy(true);setError('');
  void api('/recovery/superadmin','POST',{email,code,new_password:pw})
   .then(()=>{setDone('Password set. Every session for that account was signed out. Sign in with the new password.')})
   .catch((err:Error)=>setError(err.message))
   .finally(()=>setBusy(false))}}>
  <p className="recovery-note">Use the recovery code set on the server. Nothing is emailed.</p>
  <label>Superadmin email<input name="email" type="email" required autoComplete="username" maxLength={254}/></label>
  <label>Recovery code<input name="code" type="password" required minLength={8} maxLength={200} autoComplete="off"/></label>
  <label>New password<input name="new_password" type="password" required minLength={12} maxLength={128} autoComplete="new-password"/></label>
  {error&&<p className="live-error" role="alert">{error}</p>}
  <div className="live-form-actions">
   <button className="button primary" disabled={busy}>{busy?'Setting…':'Set new password'}</button>
   <button type="button" className="live-secondary" disabled={busy} onClick={()=>{setOpen(false);setError('')}}>Cancel</button>
  </div>
 </form>;
}
