import {useSyncExternalStore} from 'react';
export type Theme='dark'|'light';
const KEY='accadon:theme';const subs=new Set<()=>void>();
function read():Theme{try{return localStorage.getItem(KEY)==='dark'?'dark':'light'}catch{return 'light'}}
let current:Theme=read();
function apply(){const dark=false;/* dark is off until it passes the same contrast checks as light */document.documentElement.dataset.theme=current;document.body.classList.toggle('glass-on',dark);document.body.classList.toggle('pub-dark',dark&&document.body.dataset.pub==='1')}
export function initTheme(){apply()}
export function setPublicPage(on:boolean){if(on)document.body.dataset.pub='1';else delete document.body.dataset.pub;apply()}
export function toggleTheme(origin?:HTMLElement|null){
 const change=()=>{current=current==='dark'?'light':'dark';try{localStorage.setItem(KEY,current)}catch{}apply();subs.forEach(f=>f())};
 const d=document as Document&{startViewTransition?:(cb:()=>void)=>{ready:Promise<void>;finished:Promise<void>}};
 if(!d.startViewTransition||window.matchMedia('(prefers-reduced-motion: reduce)').matches){change();return}
 const root=document.documentElement;root.dataset.vt='reveal';
 const t=d.startViewTransition(change);
 if(origin){const r=origin.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,rad=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
  t.ready.then(()=>{root.animate({clipPath:[`circle(0px at ${x}px ${y}px)`,`circle(${rad}px at ${x}px ${y}px)`]},{duration:450,easing:'cubic-bezier(.65,0,.35,1)',pseudoElement:'::view-transition-new(root)'})}).catch(()=>{})}
 t.finished.finally(()=>{delete root.dataset.vt})}
export function useTheme():Theme{return useSyncExternalStore(f=>{subs.add(f);return()=>{subs.delete(f)}},()=>current)}
