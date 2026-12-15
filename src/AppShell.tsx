import {useState,type ReactNode} from 'react';
import {Brand} from './Brand';
import {KitIcon} from './KitIcon';
import {CelebrationHost} from './KitFeedback';

/* ONE shell for every signed-in role, built to the reference: a horizontal top
   bar with the brand at the left, one nav with an active pill, and settings and
   notifications at the right. Roles with more sections than fit get the rest
   under More, and the narrow layout turns the whole nav into a drawer. The same
   props as before, so every page inherits it without changes. */
export type ShellItem={id:string;label:string;icon?:string};
export type ShellUser={name:string;email:string};

const initials=(n:string)=>n.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'A';

export function AppShell({brand,role,items,active,onSelect,user,onSignOut,notifications,children,flush}:{
 brand:string;role:string;items:ShellItem[];active:string;onSelect:(id:string)=>void;
 user:ShellUser;onSignOut:()=>void;notifications?:ReactNode;children:ReactNode;flush?:boolean}){
 const [drawer,setDrawer]=useState(false),[more,setMore]=useState(false),[account,setAccount]=useState(false);
 const inline=items.slice(0,6),overflow=items.slice(6);
 const pick=(id:string)=>{setDrawer(false);setMore(false);setAccount(false);onSelect(id)};
 return <main className="live-shell app-shell tb-shell">
  <header className="tb-bar">
   <div className="tb-brand"><span className="tb-mark"><Brand/></span><span className="tb-brand-text"><b>{brand}</b><small>{role}</small></span></div>
   <nav className="tb-nav" aria-label={role+' navigation'}>
    {inline.map(it=><button type="button" key={it.id} aria-current={active===it.id?'page':undefined} onClick={()=>pick(it.id)}>{it.label}</button>)}
    {overflow.length>0&&<div className="tb-more">
     <button type="button" aria-expanded={more} aria-haspopup="menu" onClick={()=>setMore(v=>!v)}>More<KitIcon name="down"/></button>
     {more&&<div className="tb-more-menu" role="menu">{overflow.map(it=><button type="button" role="menuitem" key={it.id} aria-current={active===it.id?'page':undefined} onClick={()=>pick(it.id)}>{it.label}</button>)}</div>}
    </div>}
   </nav>
   <div className="tb-right">
    <span className="tb-live"><span className="ui-chip green">LIVE DATA</span></span>
    {notifications}
    <button type="button" className="tb-icon" aria-label="Settings" title="Settings" onClick={()=>pick('settings')}><KitIcon name="gear"/></button>
    <div className="tb-account">
     <button type="button" className="tb-account-btn" aria-expanded={account} aria-haspopup="menu" onClick={()=>setAccount(v=>!v)}><span className="tb-avatar" aria-hidden="true">{initials(user.name)}</span><span className="tb-account-name">{user.name}</span></button>
     {account&&<div className="tb-more-menu tb-account-menu" role="menu"><small>{user.email}</small><button type="button" role="menuitem" onClick={()=>pick('account')}>My account</button><button type="button" role="menuitem" onClick={onSignOut}>Sign out</button></div>}
    </div>
    <button type="button" className="tb-menu" aria-expanded={drawer} aria-controls="tb-drawer" onClick={()=>setDrawer(v=>!v)}>{drawer?'Close':'Menu'}</button>
   </div>
  </header>
  {drawer&&<nav id="tb-drawer" className="tb-drawer" aria-label={role+' navigation'}>
   {items.map(it=><button type="button" key={it.id} aria-current={active===it.id?'page':undefined} onClick={()=>pick(it.id)}>{it.label}</button>)}
   <button type="button" onClick={onSignOut}>Sign out</button>
  </nav>}
  <section className="tb-main">
   <div className={"app-content"+(flush?" app-content-flush":"")}>{children}</div>
  </section>
  <CelebrationHost/>
 </main>;
}
