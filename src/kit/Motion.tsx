import {useEffect,useRef,useState,type ReactNode} from 'react';
import {DUR,STAGGER_MAX,staggerDelay,reducedMotion} from '../motion';

/* The entrance primitives. Both read the shared gate through the CSS class the
   app sets on <html>, so prefers-reduced-motion turns them off in one place
   rather than each component checking for itself. */

/* A card lands once, on mount: opacity, 26px rise, a hair of scale. It never
   replays on a data refresh - a refresh updates numbers in place. */
export function CardLand({children,index=0,className=''}:{children:ReactNode;index?:number;className?:string}){
 const [landed,setLanded]=useState(false);
 useEffect(()=>{const t=setTimeout(()=>setLanded(true),0);return()=>clearTimeout(t)},[]);
 return <div className={'rk-land'+(landed?' is-in':'')+' '+className} style={{animationDelay:`${staggerDelay(index,0.07)}s`}}>{children}</div>;
}

/* A row reveal, capped: past ten rows the rest appear with the tenth, because a
   stagger longer than that arrives after the user has read the row anyway. */
export function RowReveal({children,index=0,className=''}:{children:ReactNode;index?:number;className?:string}){
 const capped=Math.min(index,STAGGER_MAX-1);
 return <div className={'rk-row-in '+className} style={{animationDelay:`${(capped*0.08).toFixed(2)}s`}}>{children}</div>;
}

/* True for a moment when a value changes, so an element that is already on the
   screen can mark the change without a wrapper element and without touching the
   DOM the component renders. */
export function usePopOnChange(value:string|number):boolean{
 const prev=useRef(value);
 const [pop,setPop]=useState(false);
 useEffect(()=>{
  if(prev.current===value){prev.current=value;return}
  prev.current=value;
  if(reducedMotion())return;
  setPop(true);
  const t=setTimeout(()=>setPop(false),320);
  return ()=>clearTimeout(t);
 },[value]);
 return pop;
}

/* A badge that pops when its value changes - the one place a small overshoot
   earns its keep, and only on a status change, never on a keystroke. */
export function BadgePop({children,value}:{children:ReactNode;value:string|number}){
 const prev=useRef(value);
 const [pop,setPop]=useState(false);
 useEffect(()=>{if(prev.current===value){prev.current=value;return}prev.current=value;setPop(true);const t=setTimeout(()=>setPop(false),DUR.fast*1000);return()=>clearTimeout(t)},[value]);
 return <span className={'rk-badge'+(pop?' is-pop':'')}>{children}</span>;
}

/* The count-up, for a figure that already exists on the screen. It renders the
   same text the component rendered before, so the layout is identical: only the
   way the number arrives is different, and it arrives once per mount. */
export function Count({value}:{value:number}){
 const [shown,setShown]=useState(reducedMotion()?value:0);
 const done=useRef(false);
 useEffect(()=>{
  if(done.current){setShown(value);return}
  done.current=true;
  if(reducedMotion()||!Number.isFinite(value)){setShown(value);return}
  const start=performance.now();let raf=0;
  const tick=(now:number)=>{
   const p=Math.min(1,(now-start)/(DUR.count*1000));
   const eased=1-Math.pow(1-p,3);
   setShown(Math.round(value*eased));
   if(p<1)raf=requestAnimationFrame(tick);else setShown(value);
  };
  raf=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(raf);
 },[value]);
 /* a fragment, not a span: the app has a `.live-metrics span` colour rule and a
    wrapper element would quietly change the figure's colour */
 return <>{shown}</>;
}
