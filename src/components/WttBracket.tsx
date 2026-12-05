import {useLayoutEffect,useRef,useState,type ReactNode} from 'react';

export type BracketCard={key:string;node:ReactNode;hot?:boolean};
export type BracketRound={name:string;cards:BracketCard[]};

/* Avatar slot initials; placeholder entrants (feeder slots) get a dash. */
export const wttInitials=(n:string)=>/^(winner|loser|to be decided|league rank|bye)/i.test(n.trim())?'–':n.split(/[\s/]+/).filter(Boolean).slice(0,2).map(w=>w[0].toUpperCase()).join('');

/* Connected knockout bracket: cards joined by measured elbow links between
   rounds. A link is orange ("hot") once its source match has a certified
   winner who actually advances; pending links stay grey. */
export function WttBracket({rounds,activeRound}:{rounds:BracketRound[];activeRound?:string}){
 const wrap=useRef<HTMLDivElement>(null);
 const [paths,setPaths]=useState<{d:string;hot:boolean}[]>([]);
 const [size,setSize]=useState<[number,number]>([0,0]);
 useLayoutEffect(()=>{
  const el=wrap.current;if(!el)return;
  const draw=()=>{
   const base=el.getBoundingClientRect();const out:{d:string;hot:boolean}[]=[];
   for(let r=0;r<rounds.length-1;r++){
    const cur=rounds[r].cards.length,nxt=rounds[r+1].cards.length;
    if(!cur||!nxt)continue;
    for(let i=0;i<cur;i++){
     const t=Math.min(nxt-1,Math.floor(i*nxt/cur));
     const s=el.querySelector(`[data-brk="${r}-${i}"] .wttx-match`)?.getBoundingClientRect();
     const d=el.querySelector(`[data-brk="${r+1}-${t}"] .wttx-match`)?.getBoundingClientRect();
     if(!s||!d)continue;
     const x1=s.right-base.left,y1=s.top+s.height/2-base.top;
     const x2=d.left-base.left,y2=d.top+d.height/2-base.top;
     const mx=(x1+x2)/2;
     out.push({d:`M${x1.toFixed(1)},${y1.toFixed(1)}H${mx.toFixed(1)}V${y2.toFixed(1)}H${x2.toFixed(1)}`,hot:!!rounds[r].cards[i].hot});
    }
   }
   setPaths(out);setSize([el.scrollWidth,el.scrollHeight]);
  };
  const ro=new ResizeObserver(draw);ro.observe(el);draw();
  return ()=>ro.disconnect();
 },[rounds]);
 return <div className="wttx-bracket-scroll" tabIndex={0} role="region" aria-label="Scrollable knockout bracket">
  <div className="wttx-bracket-wrap" ref={wrap}>
   <svg className="wttx-links" width={size[0]} height={size[1]} aria-hidden="true">{paths.map((p,i)=><path key={i} d={p.d} className={p.hot?'hot':undefined}/>)}</svg>
   <div className="competition-bracket wttx-bracket">{rounds.map((r,ri)=><div className={`competition-round wttx-bcol${activeRound===r.name?' active-round':''}`} id={`wttx-round-${r.name.replace(/\W+/g,'-')}`} key={r.name}><h4>{r.name}</h4><div className="wttx-bcol-matches">{r.cards.map((c,mi)=><div className="wttx-node" data-brk={`${ri}-${mi}`} key={c.key}>{c.node}</div>)}</div></div>)}</div>
  </div>
 </div>;
}
