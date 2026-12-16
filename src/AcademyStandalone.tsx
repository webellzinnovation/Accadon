import {useEffect,useState} from 'react';
import {AppShell} from './AppShell';
import {NotificationBell} from './NotificationBell';
import {PlayersPage,AssessmentsPage,SubscriptionsPage,MyAccountPage} from './AcademyPages';
import {AcademyDashboard} from './AcademyDashboard';
import {api} from './LiveWorkspace';

/* Direct routes for the three academy-owner pages, so each has its own URL and
   the same single shell. The workspace keeps its own menu; these exist so a page
   can be opened and judged on its own. */
const PAGES={dashboard:{label:'Dashboard',el:<AcademyDashboard/>},players:{label:'Players',el:<PlayersPage/>},assessments:{label:'Assessments',el:<AssessmentsPage/>},subscriptions:{label:'Subscriptions',el:<SubscriptionsPage/>},account:{label:'My account',el:null}} as const;
type PageId=keyof typeof PAGES;
const ITEMS=[{id:'dashboard',label:'Dashboard'},{id:'players',label:'Players'},{id:'assessments',label:'Assessments'},{id:'subscriptions',label:'Subscriptions'},{id:'account',label:'My account'}];

export function AcademyStandalone({page}:{page:PageId}){
 const [user,setUser]=useState<{display_name:string;email:string;academy_name?:string}|null>(null),[error,setError]=useState('');
 useEffect(()=>{void (async()=>{try{const me=await api('/me');if(!me.user){window.location.assign(import.meta.env.BASE_URL+'signin-as');return}setUser({display_name:me.user.display_name,email:me.user.email,academy_name:me.academy?.name})}catch(e){setError((e as Error).message)}})()},[]);
 if(error)return <main className="simple-page"><p className="live-error" role="alert">{error}</p></main>;
 if(!user)return <main className="simple-page"><p role="status" className="live-muted">Opening…</p></main>;
 return <AppShell scope="academy" brand={user.academy_name||'Academy'} role="Academy admin" items={ITEMS} active={page}
  onSelect={id=>{window.location.assign(import.meta.env.BASE_URL+'academy/'+id)}}
  user={{name:user.display_name,email:user.email}} onSignOut={()=>{void api('/logout','POST',{}).then(()=>window.location.assign(import.meta.env.BASE_URL+'signin-as'))}}
  notifications={<NotificationBell/>} create>
  {page==='account'?<MyAccountPage onSignOut={()=>{void api('/logout','POST',{}).then(()=>window.location.assign(import.meta.env.BASE_URL+'signin-as'))}}/>:PAGES[page].el}
 </AppShell>;
}
