import {useEffect,useRef,useState} from 'react';
import {api} from './LiveWorkspace';

declare global{interface Window{google?:{accounts:{id:{initialize:(c:{client_id:string;callback:(r:{credential:string})=>void})=>void;renderButton:(el:HTMLElement,o:Record<string,unknown>)=>void}}}}}

/** Official "Sign in with Google" button: loads the GSI client only when the
 *  server reports a configured client id, and hides itself (no fake button)
 *  when Google sign-in is not configured or the client cannot load. */
export function GoogleButton({portal,onDone,onError}:{portal:'workspace'|'partner';onDone:()=>Promise<void>|void;onError:(message:string)=>void}){
 const [clientId,setClientId]=useState<string|null>(null);
 const [failed,setFailed]=useState(false);
 const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{let on=true;api('/auth/config').then(r=>{if(on)setClientId((r as {google_client_id:string|null}).google_client_id)}).catch(()=>{if(on)setFailed(true)});return()=>{on=false}},[]);
 useEffect(()=>{
  if(!clientId)return;
  const start=()=>{try{
   window.google!.accounts.id.initialize({client_id:clientId,callback:r=>{void (async()=>{try{await api('/auth/google','POST',{credential:r.credential,portal});await onDone()}catch(e){onError((e as Error).message)}})()}});
   if(host.current)window.google!.accounts.id.renderButton(host.current,{type:'standard',theme:'outline',size:'large',text:'continue_with',shape:'pill',width:300});
  }catch{setFailed(true)}};
  if(window.google?.accounts?.id){start();return}
  const s=document.createElement('script');
  s.src='https://accounts.google.com/gsi/client';s.async=true;
  s.onload=start;s.onerror=()=>setFailed(true);
  document.head.appendChild(s);
 },[clientId,portal,onDone,onError]);
 if(failed)return <p className="live-muted">Google sign-in could not be loaded. Use your email and password below.</p>;
 if(!clientId)return null;
 return <><div className="google-signin-or"><span>or</span></div><div className="google-signin" ref={host}/></>;
}
