import {useState,useRef,useEffect,type ReactNode} from 'react';
import {Brand} from './Brand';
import {KitIcon} from './KitIcon';
import {designOf} from './design/surfaces';
import {CelebrationHost} from './KitFeedback';
import {CREATE_ACTIONS,createForRoute,createHref,type CreateAction} from './CreateActions';

/* ONE shell for every signed-in role, built to the reference: a horizontal top
   bar with the brand at the left, one nav with an active pill, and settings and
   notifications at the right. Roles with more sections than fit get the rest
   under More, and the narrow layout turns the whole nav into a drawer. The same
   props as before, so every page inherits it without changes. */
export type ShellItem={id:string;label:string;icon?:string};
export type ShellUser={name:string;email:string};

const initials=(n:string)=>n.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'A';
/* Short dock labels: four items plus the raised centre button have to read at
   390 without truncating, so the dock never shows an ellipsis. */
const DOCK_LABEL:Record<string,string>={dashboard:'Home',overview:'Home',entries:'Entries',activity:'Activity',players:'Players',profile:'Profile',assessments:'Tests',children:'Kids',subscriptions:'Plans',staff:'Staff',settings:'Settings',batches:'Batches',tournaments:'Events',academies:'Clubs',umpiring:'Umpiring',account:'Account','my account':'Account'};
/* The dock's four labels are the user's own words, given 20:31: Players, Tests,
   Plans, Academy. Single words, because four two-word labels plus the raised
   centre button do not fit a phone at the label step. */
const DOCK_WORD:Record<string,string>={players:'Players',assessments:'Tests',assessment:'Tests','player plans':'Plans','player plan':'Plans',plans:'Plans','plans & subscriptions':'Plans','users & roles':'People','academy plan':'Academy',academy:'Academy'};
const dockLabel=(id:string,label:string)=>DOCK_LABEL[id]||DOCK_WORD[label.trim().toLowerCase()]||label;
/* Every page gets its own icon, by meaning: events are a trophy, entries a
   ticket, progress a chart, activity a pulse — never the same grid/list twice. */
const NAV_ICON:Record<string,string>={home:'home',dashboard:'home',overview:'home',tournaments:'trophy',entries:'ticket',progress:'chart',activity:'pulse',batches:'batch',players:'people',children:'kids',profile:'user',account:'user','my account':'user',assessments:'clipboard',assess:'clipboard',subscriptions:'card',subs:'card',plans:'card',subscription:'card',staff:'shield',users:'shield',settings:'gear',academies:'building',academy:'building',umpiring:'flag',officiating:'flag',seasons:'layers',notifications:'bell',alerts:'bell',announcements:'megaphone',payments:'wallet',fees:'receipt',website:'globe',requests:'inbox',audit:'audit',attendance:'attend'};
const navIcon=(it:ShellItem)=>it.icon||NAV_ICON[it.id]||NAV_ICON[it.label.trim().toLowerCase()]||'spark';
const MORE_GROUP=(id:string)=>['tournaments','entries','seasons','officiating','umpiring'].includes(id)?'Play':['players','batches','attendance','assessments','assess','progress','activity','children','academies','website'].includes(id)?'Academy':['profile','account','settings'].includes(id)?'Account':'Manage';

export function AppShell({brand,role,items,active,onSelect,user,onSignOut,notifications,children,flush,create,scope,fullHeader}:{
 brand:string;role:string;items:ShellItem[];active:string;onSelect:(id:string)=>void;
 user:ShellUser;onSignOut:()=>void;notifications?:ReactNode;children:ReactNode;flush?:boolean;create?:boolean;scope?:string;fullHeader?:boolean}){
 /* the surface's design comes from one list, and the old stylesheets only match
    under [data-design="legacy"], so a converted surface cannot inherit an old rule */
 useEffect(()=>{document.documentElement.dataset.design=designOf((scope?scope+':':'')+active)},[scope,active]);
 const [drawer,setDrawer]=useState(false),[more,setMore]=useState(false),[account,setAccount]=useState(false),[createOpen,setCreateOpen]=useState(false),[moreOpen,setMoreOpen]=useState(false);
 /* the plus: one create action for this page, or the short list when the page has none */
 const here=typeof window!=='undefined'?window.location.pathname:'';
 const direct=create?createForRoute(here):undefined;
 const openCreate=()=>{if(!create){setDrawer(v=>!v);return}if(direct){window.location.assign(createHref(direct));return}setCreateOpen(true)};
 const goCreate=(a:CreateAction)=>{setCreateOpen(false);window.location.assign(createHref(a))};
 /* the sheet drags down under the finger; past a threshold it dismisses, short of it springs back */
 const [dragY,setDragY]=useState(0);
 const drag=useRef<{start:number;on:boolean}|null>(null);
 const onDown=(e:React.PointerEvent)=>{drag.current={start:e.clientY,on:true};(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)};
 const onMove=(e:React.PointerEvent)=>{if(!drag.current?.on)return;setDragY(Math.max(0,e.clientY-drag.current.start))};
 const endDrag=()=>{if(!drag.current)return;const moved=dragY;drag.current.on=false;if(moved>120){setCreateOpen(false)}setDragY(0)};
 const dragProgress=Math.min(1,dragY/160);
 /* Escape and the back button both close the sheet, and the blur is derived from
    the sheet being present, so it cannot be left behind by either route. */
 useEffect(()=>{if(!createOpen&&!moreOpen)return;const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape'){setCreateOpen(false);setMoreOpen(false)}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[createOpen,moreOpen]);
 /* The nav can never paint under the icon cluster. It measures how many items
    fit in the space the bar leaves it and keeps the rest under More; the nav also
    clips, so a label can never draw over the bell even for the one frame before
    the measurement lands. The bar's width is the only input, so the measurement
    cannot feed back into itself. */
 const navRef=useRef<HTMLElement|null>(null);
 const barRef=useRef<HTMLElement|null>(null);
 const [fit,setFit]=useState(items.length);
 useEffect(()=>{
  const nav=navRef.current,bar=barRef.current;if(!nav||!bar)return;
  let frame=0;
  const measure=()=>{
   const btns=[...nav.querySelectorAll<HTMLElement>('[data-nav-item]')];
   if(!btns.length)return;
   const gap=parseFloat(getComputedStyle(nav).columnGap||'4')||4;
   const more=nav.querySelector<HTMLElement>('[data-nav-more]');
   const moreW=more&&more.offsetWidth?more.offsetWidth:92;
   const avail=nav.clientWidth;
   let used=0,count=0;
   for(let i=0;i<btns.length;i++){
    const next=used+(count?gap:0)+btns[i].offsetWidth;
    const reserve=i===btns.length-1?0:moreW+gap;
    if(next+reserve<=avail){used=next;count++}else break;
   }
   setFit(Math.max(1,count));
  };
  const reflow=()=>{cancelAnimationFrame(frame);setFit(items.length);frame=requestAnimationFrame(measure)};
  reflow();
  const ro=new ResizeObserver(reflow);ro.observe(bar);
  document.fonts?.ready.then(()=>reflow()).catch(()=>{});
  return()=>{cancelAnimationFrame(frame);ro.disconnect()};
 },[items]);
 const inline=items.slice(0,fit),overflow=items.slice(fit);
 /* the dropdown is placed from the button's own rect, so the nav's clip cannot
    cut it off and it stays under the button at any width */
 const moreBtn=useRef<HTMLButtonElement|null>(null);
 const [morePos,setMorePos]=useState<{left:number;top:number}|null>(null);
 const toggleMore=()=>{
  if(more){setMore(false);return}
  const r=moreBtn.current?.getBoundingClientRect();
  if(r)setMorePos({left:Math.max(8,Math.min(r.left,window.innerWidth-244-12)),top:r.bottom+6});
  setMore(true);
 };
 useEffect(()=>{if(!more)return;const close=()=>setMore(false);window.addEventListener('scroll',close,{passive:true});window.addEventListener('resize',close);return()=>{window.removeEventListener('scroll',close);window.removeEventListener('resize',close)}},[more]);
 const pick=(id:string)=>{setDrawer(false);setMore(false);setAccount(false);setMoreOpen(false);onSelect(id)};
 return <main className="live-shell app-shell tb-shell" data-scope={scope||''}>
  <div className="tb-band" data-header={fullHeader ? 'full' : undefined}>
  <header className="tb-bar" ref={barRef}>
   <div className="tb-brand"><span className="tb-mark" role="img" aria-label={brand}><Brand/></span></div>
   <nav className="tb-nav" aria-label={role+' navigation'} ref={navRef}>
    {inline.map(it=><button type="button" data-nav-item="" key={it.id} aria-current={active===it.id?'page':undefined} onClick={()=>pick(it.id)}>{it.label}</button>)}
    {overflow.length>0&&<div className="tb-more">
     <button type="button" data-nav-more="" ref={moreBtn} aria-expanded={more} aria-haspopup="menu" onClick={toggleMore}>More<KitIcon name="down"/></button>
     {more&&<div className="tb-more-menu" role="menu" style={morePos??undefined}>{overflow.map(it=><button type="button" role="menuitem" key={it.id} aria-current={active===it.id?'page':undefined} onClick={()=>pick(it.id)}>{it.label}</button>)}</div>}
    </div>}
   </nav>
   <div className="tb-right">
    {notifications}
    <button type="button" className="tb-icon" aria-label="Settings" title="Settings" onClick={()=>pick('settings')}><KitIcon name="gear"/></button>
    <div className="tb-account">
     <button type="button" className="tb-account-btn" aria-expanded={account} aria-haspopup="menu" onClick={()=>setAccount(v=>!v)}><span className="tb-avatar" aria-hidden="true">{initials(user.name)}</span><span className="tb-account-id"><b>{user.name}</b><small>{brand}</small></span></button>
     {account&&<div className="tb-more-menu tb-account-menu" role="menu"><small className="tb-account-who">{user.name} · {role}</small><small>{brand}</small><small>{user.email}</small><button type="button" role="menuitem" onClick={()=>pick('account')}>My account</button><button type="button" role="menuitem" onClick={onSignOut}>Sign out</button></div>}
    </div>
    <button type="button" className="tb-menu" aria-expanded={drawer} aria-controls="tb-drawer" onClick={()=>setDrawer(v=>!v)}>{drawer?'Close':'Menu'}</button>
   </div>
  </header>
  </div>
  <nav className="rm-dock" aria-label={role+' shortcuts'}>
   {items.slice(0,2).map(it=><button type="button" key={it.id} aria-current={active===it.id?'page':undefined} onClick={()=>pick(it.id)}><KitIcon name={navIcon(it)}/><span>{dockLabel(it.id,it.label)}</span></button>)}
   <button type="button" className="rm-dock-centre rm-dock-more" aria-label="More pages" aria-expanded={moreOpen} aria-haspopup="dialog" title="More pages" onClick={()=>setMoreOpen(true)}><KitIcon name="more"/><span>More</span></button>
   {items.slice(2,4).map(it=><button type="button" key={it.id} aria-current={active===it.id?'page':undefined} onClick={()=>pick(it.id)}><KitIcon name={navIcon(it)}/><span>{dockLabel(it.id,it.label)}</span></button>)}
  </nav>
  {moreOpen&&<div className="cr-backdrop rm-more-backdrop" onClick={e=>{if(e.target===e.currentTarget)setMoreOpen(false)}}>
   <div className="cr-sheet rm-more-sheet" role="dialog" aria-label="More pages" aria-modal="true">
    <header><h2>More pages</h2><button type="button" className="app-circle-button" aria-label="Close more pages" onClick={()=>setMoreOpen(false)}><KitIcon name="close"/></button></header>
    <p className="cr-sub">{role} · every page, grouped. Tap one to open it.</p>
    {create&&<><h3 className="rm-more-group">Create</h3><ul>{CREATE_ACTIONS.map(a=><li key={a.id}><button type="button" onClick={()=>{setMoreOpen(false);goCreate(a)}}><span className="rm-more-icon"><KitIcon name="plus"/></span><span><b>{a.label}</b><small>{a.hint}</small></span><KitIcon name="arrow"/></button></li>)}</ul></>}
    {['Play','Academy','Manage','Account'].map(g=>{const rows=items.filter(it=>MORE_GROUP(it.id)===g);if(!rows.length)return null;return <div key={g}><h3 className="rm-more-group">{g}</h3><ul>{rows.map(it=><li key={it.id}><button type="button" aria-current={active===it.id?'page':undefined} className={active===it.id?'is-active':undefined} onClick={()=>pick(it.id)}><span className="rm-more-icon"><KitIcon name={navIcon(it)}/></span><span><b>{it.label}</b><small>{dockLabel(it.id,it.label)}</small></span><KitIcon name="arrow"/></button></li>)}</ul></div>})}
    <h3 className="rm-more-group">Session</h3>
    <ul><li><button type="button" onClick={()=>{setMoreOpen(false);onSignOut()}}><span className="rm-more-icon"><KitIcon name="left"/></span><span><b>Sign out</b><small>{user.name}</small></span><KitIcon name="arrow"/></button></li></ul>
   </div>
  </div>}
  {createOpen&&create&&<div className="cr-backdrop" style={{background:`rgba(17,17,17,calc(var(--cr-tint,.22) * ${(1-0.6*dragProgress).toFixed(2)}))`,backdropFilter:`blur(calc(var(--cr-blur,6px) * ${(1-0.55*dragProgress).toFixed(2)}))`}} onClick={e=>{if(e.target===e.currentTarget)setCreateOpen(false)}}>
   <div className={'cr-sheet'+(dragY>0?' is-dragging':'')} role="dialog" aria-label="Create" aria-modal="true"
    style={{transform:`translateY(${dragY}px)`}}
    onPointerDown={onDown} onPointerMove={onMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
    <header><h2>Create</h2><button type="button" className="app-circle-button" aria-label="Close create sheet" onClick={()=>setCreateOpen(false)}><KitIcon name="close"/></button></header>
    <p className="cr-sub">Pick what to add. Each one opens its own form on its own page.</p>
    <ul>{CREATE_ACTIONS.map(a=><li key={a.id}><button type="button" onClick={()=>goCreate(a)}><span><b>{a.label}</b><small>{a.hint}</small></span><KitIcon name="arrow"/></button></li>)}</ul>
   </div>
  </div>}
  {drawer&&<nav id="tb-drawer" className="tb-drawer" aria-label={role+' navigation'}>
   {items.map(it=><button type="button" key={it.id} aria-current={active===it.id?'page':undefined} onClick={()=>pick(it.id)}><KitIcon name={navIcon(it)}/> {it.label}</button>)}
   <button type="button" onClick={onSignOut}>Sign out</button>
  </nav>}
  <section className="tb-main">
   <div className={"app-content"+(flush?" app-content-flush":"")}>{children}</div>
  </section>
  <CelebrationHost/>
 </main>;
}
