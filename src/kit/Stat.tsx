import {useEffect,useRef,useState} from 'react';
import {DUR,reducedMotion} from '../motion';

/* One stat tile, used wherever a figure is shown: a dashboard, a page header, a
   section. The anatomy is fixed on purpose - one figure, one delta, one
   micro-visual, one link - because a tile that drifts between screens is what
   made these read as blank. Nothing here animates on a refetch or a keystroke:
   the count-up runs once, on mount, and never again. */


/* Counts from zero to the value once. A figure that is text (a role, a scope)
   is never counted. */
export function useCountUp(value:number,duration=DUR.count*1000){
 const [shown,setShown]=useState(reducedMotion()?value:0);
 const done=useRef(false);
 useEffect(()=>{
  if(done.current){setShown(value);return}
  done.current=true;
  if(reducedMotion()||!Number.isFinite(value)){setShown(value);return}
  const start=performance.now();let raf=0;
  const tick=(now:number)=>{
   const p=Math.min(1,(now-start)/duration);
   /* ease-out, so the number settles rather than stopping dead */
   /* the reference's counter curve, expressed as an ease-out cubic */
   const eased=1-Math.pow(1-p,3);
   setShown(Math.round(value*eased));
   if(p<1)raf=requestAnimationFrame(tick);else setShown(value);
  };
  raf=requestAnimationFrame(tick);
  return ()=>cancelAnimationFrame(raf);
 },[value,duration]);
 return shown;
}

export type StatBar={label:string;value:number;tone?:'ink'|'quiet'|'accent'};

/* Mini bars: real counts, never decoration. Rendered as divs so the heights are
   exact and no SVG viewBox can round them away. */
function MiniBars({bars}:{bars:StatBar[]}){
 const max=Math.max(1,...bars.map(b=>b.value));
 return <div className="rk-stat-bars" role="img" aria-label={bars.map(b=>`${b.label} ${b.value}`).join(', ')}>
  {bars.map(b=><span key={b.label} className={'rk-stat-bar'+(b.tone==='accent'?' is-accent':b.tone==='quiet'?' is-quiet':'')} style={{height:`${Math.max(4,Math.round((b.value/max)*100))}%`}} title={`${b.label}: ${b.value}`}/>)}
 </div>;
}

export function Stat({label,value,text,delta,deltaTone='quiet',bars,link,anchor,loading}:{
 label:string;
 value?:number;
 text?:string;
 delta?:string;
 deltaTone?:'up'|'down'|'quiet';
 bars?:StatBar[];
 link?:{label:string;href:string;onClick?:()=>void};
 anchor?:boolean;
 loading?:boolean;
}){
 const counted=useCountUp(value??0);
 const shown=value===undefined?'':String(counted);
 return <article className={'rk-stat'+(anchor?' is-anchor':'')+(loading?' is-loading':'')}>
  <small className="rk-stat-label">{label}</small>
  <div className="rk-stat-figure">{value===undefined?<span className="rk-stat-text">{text}</span>:<span className="rk-num">{shown}</span>}{delta&&<span className={'rk-stat-delta is-'+deltaTone}>{delta}</span>}</div>
  {bars&&bars.length>0?<MiniBars bars={bars}/>:<span className="rk-stat-rule" aria-hidden="true"/>}
  {link&&<a className="rk-stat-link" href={link.href} onClick={e=>{if(link.onClick){e.preventDefault();link.onClick()}}}>{link.label} <span aria-hidden="true">→</span></a>}
 </article>;
}

/* A table with nothing in it keeps its shape: the header and the filters stay,
   and the body collapses to two centred lines. No illustration, no zero. */
export function EmptyBody({what,next,cols}:{what:string;next:string;cols:number}){
 return <tr className="rk-empty-row"><td colSpan={cols}>
  <p className="rk-empty-what">{what}</p>
  <p className="rk-empty-next">{next}</p>
 </td></tr>;
}
