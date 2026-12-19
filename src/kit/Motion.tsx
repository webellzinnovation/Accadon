import {useEffect,useRef,useState,type ReactNode} from 'react';
import {DUR,STAGGER_MAX,staggerDelay} from '../motion';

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

/* A badge that pops when its value changes - the one place a small overshoot
   earns its keep, and only on a status change, never on a keystroke. */
export function BadgePop({children,value}:{children:ReactNode;value:string|number}){
 const prev=useRef(value);
 const [pop,setPop]=useState(false);
 useEffect(()=>{if(prev.current===value){prev.current=value;return}prev.current=value;setPop(true);const t=setTimeout(()=>setPop(false),DUR.fast*1000);return()=>clearTimeout(t)},[value]);
 return <span className={'rk-badge'+(pop?' is-pop':'')}>{children}</span>;
}
