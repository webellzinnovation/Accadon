import {useState,type ReactNode} from 'react';
import {Brand} from './Brand';
import {KitIcon} from './KitIcon';
import {CelebrationHost} from './KitFeedback';

/* ONE shell for every signed-in role. Same geometry, row height, icon size, type,
   spacing, active state, collapsed behaviour and header in every role; the only
   difference is the item list and the page content. Built once so a second shell
   cannot appear again. */
export type ShellItem={id:string;label:string;icon?:string};
export type ShellUser={name:string;email:string};

export function AppShell({brand,role,items,active,onSelect,user,onSignOut,notifications,children,flush}:{
 brand:string;role:string;items:ShellItem[];active:string;onSelect:(id:string)=>void;
 user:ShellUser;onSignOut:()=>void;notifications?:ReactNode;children:ReactNode;flush?:boolean}){
 const [menuOpen,setMenuOpen]=useState(false);
 return <main className="live-shell app-shell">
  <aside className={'live-sidebar app-sidebar'+(menuOpen?' menu-open':'')}>
   <div className="app-sidebar-brand"><Brand/><small>{brand}</small></div>
   <span className="app-role-badge">{role}</span>
   <button type="button" className="app-menu-toggle" aria-expanded={menuOpen} aria-controls="app-shell-nav" onClick={()=>setMenuOpen(v=>!v)}>{menuOpen?'Close menu':'Workspace menu'}</button>
   <nav id="app-shell-nav" className="app-nav" aria-label={role+' navigation'}>
    {items.map(it=><button type="button" key={it.id} aria-current={active===it.id?'page':undefined} onClick={()=>{setMenuOpen(false);onSelect(it.id)}}>{it.label}<span aria-hidden="true"><KitIcon name="arrow"/></span></button>)}
   </nav>
   <div className="app-sidebar-foot"><b>{user.name}</b><small>{user.email}</small><button type="button" onClick={onSignOut}>Sign out</button></div>
  </aside>
  <section className="app-main">
   <header className="app-topbar"><span className="app-topbar-title">{items.find(i=>i.id===active)?.label||''}</span><span className="app-topbar-actions"><span className="ui-chip green">LIVE DATA</span>{notifications}</span></header>
   <div className={"app-content"+(flush?" app-content-flush":"")}>{children}</div>
  </section>
  <CelebrationHost/>
 </main>;
}
