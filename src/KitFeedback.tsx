import {useEffect,useState,type CSSProperties} from 'react';

/* Tier two: celebration at a real milestone, never on a routine save. A page
   fires celebrate('...') and the host inside the shell draws it once. */
export type Milestone='match_won'|'tournament_completed'|'player_added'|'level_up'|'first_assessment'|'subscription_paid';
const COPY:Record<Milestone,{title:string;line:string}>={
 match_won:{title:'Match won',line:'That one is in the book. Well played.'},
 tournament_completed:{title:'Tournament complete',line:'Every result is recorded and the draws are final.'},
 player_added:{title:'Player added',line:'They are on the roster and ready for their first session.'},
 level_up:{title:'Level up',line:'Their skills have moved up a level.'},
 first_assessment:{title:'First assessment in',line:'The starting point is on record. Now it can be tracked.'},
 subscription_paid:{title:'Subscription paid',line:'The cycle is settled and the sessions are open.'}
};
const EVENT='accadon:celebrate';
export function celebrate(milestone:Milestone){window.dispatchEvent(new CustomEvent(EVENT,{detail:milestone}))}

export function CelebrationHost(){
 const [kind,setKind]=useState<Milestone|null>(null);
 useEffect(()=>{const on=(e:Event)=>{const k=(e as CustomEvent).detail as Milestone;if(COPY[k])setKind(k)};window.addEventListener(EVENT,on);return()=>window.removeEventListener(EVENT,on)},[]);
 useEffect(()=>{if(!kind)return;const t=setTimeout(()=>setKind(null),2600);return()=>clearTimeout(t)},[kind]);
 if(!kind)return null;
 const pieces=Array.from({length:16},(_,i)=>({x:(i%2?1:-1)*(20+(i*13)%90),r:(i*47)%360,d:(i%5)*40}));
 return <div className="celebration" role="status" aria-live="polite">
  <div className="celebration-paper" aria-hidden="true">{pieces.map((p,i)=><span key={i} style={{'--x':p.x+'px','--r':p.r+'deg','--d':p.d+'ms'} as CSSProperties}/>)}</div>
  <div className="celebration-card"><b>{COPY[kind].title}</b><small>{COPY[kind].line}</small></div>
 </div>;
}

/* Tier one: a saved confirmation that lands and then leaves. */
export function Flash({message,onDone}:{message:string;onDone:()=>void}){
 useEffect(()=>{const t=setTimeout(onDone,2400);return()=>clearTimeout(t)},[message,onDone]);
 return <p className="ap-flash" role="status"><span aria-hidden="true">✓</span>{message}</p>;
}
