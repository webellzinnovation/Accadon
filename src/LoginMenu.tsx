import {useEffect,useRef,useState} from 'react';
import {KitIcon} from './KitIcon';
type Item={label:string;hint:string;href:string;group?:string};
export function LoginMenu({items,onNavigate}:{items:Item[];onNavigate?:()=>void}){
 const [open,setOpen]=useState(false);const box=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open)return;const out=(e:MouseEvent)=>{if(box.current&&!box.current.contains(e.target as Node))setOpen(false)};const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};document.addEventListener('mousedown',out);document.addEventListener('keydown',key);return()=>{document.removeEventListener('mousedown',out);document.removeEventListener('keydown',key)}},[open]);
 return <div className="login-menu" ref={box}>
  <button type="button" className="login-link login-menu-trigger" aria-haspopup="menu" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><span className="pill-label">Login</span><span className="pill-icon login-menu-caret" data-open={open}><KitIcon name="arrow"/></span></button>
  {open&&<div className="login-menu-panel" role="menu">{items.map((i,idx)=><div key={i.label}>{i.group&&i.group!==items[idx-1]?.group&&<div className="login-menu-group">{i.group}</div>}<a role="menuitem" href={i.href} onClick={()=>{setOpen(false);onNavigate?.()}}><span className="login-option-icon"><KitIcon name={/organiser|organizer|umpire|super/i.test(i.label)?'crown':/academy|coach|staff/i.test(i.label)?'grid':'people'}/></span><span className="login-option-text"><b>{i.label}</b><small>{i.hint}</small></span></a></div>)}</div>}
 </div>}
