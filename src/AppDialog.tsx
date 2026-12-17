import {useEffect,useRef,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {KitIcon} from './KitIcon';
/** Native modal owns focus, Escape and inert background; all detail flows share this host. */
export function AppDialog({title,heading,onClose,children}:{title:string;heading?:ReactNode;onClose:()=>void;children:ReactNode}){
 const ref=useRef<HTMLDialogElement>(null);const close=useRef(onClose);close.current=onClose;
 useEffect(()=>{const d=ref.current!;const previous=document.activeElement as HTMLElement|null;const overflow=document.body.style.overflow;document.body.style.overflow='hidden';d.showModal();
  /* tell the sheet when there is more below the fold so the edge can show a fade instead of a sliced card */
  const sync=()=>{d.dataset.scrollEnd=d.scrollHeight-d.scrollTop-d.clientHeight>8?'more':'end'};
  sync();d.addEventListener('scroll',sync,{passive:true});
  const ro=new ResizeObserver(sync);ro.observe(d);
  return()=>{d.removeEventListener('scroll',sync);ro.disconnect();d.close();document.body.style.overflow=overflow;previous?.focus()}},[]);
 return createPortal(<dialog ref={ref} className="app-dialog" aria-label={title} onCancel={e=>{e.preventDefault();close.current()}} onClick={e=>{if(e.target===ref.current){const r=ref.current.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close.current()}}}><header className="app-dialog-heading">{heading??<h2>{title}</h2>}<button type="button" className="app-dialog-close" aria-label="Close" onClick={onClose}><KitIcon name="close"/></button></header>{children}</dialog>,document.body)}
