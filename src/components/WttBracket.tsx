import {useLayoutEffect,useRef,useState,type ReactNode} from 'react';

export type BracketCard={key:string;node:ReactNode;hot?:boolean};
export type BracketRound={name:string;cards:BracketCard[]};

/* Avatar slot initials; placeholder entrants (feeder slots) get a dash. */
export const wttInitials=(n:string)=>/^(winner|loser|to be decided|league rank|bye)/i.test(n.trim())?'–':n.split(/[\s/]+/).filter(Boolean).slice(0,1).map(w=>w[0].toUpperCase()).join('');

/* Connected knockout bracket: balanced tree. Every card is vertically centred
   on the matches that feed it, and each column pair shares one trunk x, so the
   elbows are symmetric. A link is orange ("hot") once its source match has a
   certified winner who actually advances; pending links stay grey. */
export function WttBracket({rounds,activeRound}:{rounds:BracketRound[];activeRound?:string}){
 const wrap=useRef<HTMLDivElement>(null);
 const [paths,setPaths]=useState<{d:string;hot:boolean}[]>([]);
 const [size,setSize]=useState<[number,number]>([0,0]);
 useLayoutEffect(()=>{
  const el=wrap.current;if(!el)return;
  const draw=()=>{
   const G=14;
   const colEls=[...el.querySelectorAll<HTMLElement>('.wttx-bcol')];
   // reset to natural flow for measurement
   colEls.forEach(col=>{
    const box=col.querySelector<HTMLElement>('.wttx-bcol-matches');if(box)box.style.height='';
    col.querySelectorAll<HTMLElement>('.wttx-node').forEach(n=>{n.style.position='';n.style.top='';n.style.left='';n.style.right=''});
   });
   const data=colEls.map(col=>{
    const nodes=[...col.querySelectorAll<HTMLElement>('.wttx-node')];
    return{box:col.querySelector<HTMLElement>('.wttx-bcol-matches'),nodes,h:nodes.map(n=>n.offsetHeight)};
   });
   const Y:number[][]=data.map(()=>[]);
   // first round stacks evenly
   if(data.length){let y=0;data[0].nodes.forEach((n,i)=>{Y[0][i]=y;y+=data[0].h[i]+G})}
   // later rounds: centre each card on its feeders, keep a minimum gap, stack cards with no feeders below
   for(let r=1;r<data.length;r++){
    const cur=data[r-1].nodes.length,nxt=data[r].nodes.length;
    data[r].nodes.forEach((n,j)=>{
     let top:number|undefined;
     if(cur&&nxt){
      const feeders=data[r-1].nodes.map((x,i)=>i).filter(i=>Math.min(nxt-1,Math.floor(i*nxt/cur))===j);
      if(feeders.length){
       const center=feeders.reduce((a,i)=>a+Y[r-1][i]+data[r-1].h[i]/2,0)/feeders.length;
       top=center-data[r].h[j]/2;
      }
     }
     const minTop=j?Y[r][j-1]+data[r].h[j-1]+G:0;
     if(top===undefined||top<minTop)top=minTop;
     Y[r][j]=top;
    });
   }
   let total=0;
   data.forEach((c,r)=>{if(c.nodes.length)total=Math.max(total,Y[r][c.nodes.length-1]+c.h[c.h.length-1])});
   const apply=()=>data.forEach((c,r)=>{if(c.box)c.box.style.height=total+'px';c.nodes.forEach((n,i)=>{n.style.position='absolute';n.style.top=Y[r][i]+'px';n.style.left='0';n.style.right='0'})});
   apply();
   // correction pass: centre the CARD (not the node, which may carry a schedule footer) on its feeder cards, left to right
   const cardCenter=(r:number,i:number)=>{const b=data[r].nodes[i].querySelector('.wttx-match');const rc=(b||data[r].nodes[i]).getBoundingClientRect();return rc.top+rc.height/2};
   for(let r=1;r<data.length;r++){
    const cur=data[r-1].nodes.length,nxt=data[r].nodes.length;if(!cur||!nxt)continue;
    data[r].nodes.forEach((n,j)=>{
     const feeders=data[r-1].nodes.map((x,i)=>i).filter(i=>Math.min(nxt-1,Math.floor(i*nxt/cur))===j);
     if(!feeders.length)return;
     const desired=feeders.reduce((a,i)=>a+cardCenter(r-1,i),0)/feeders.length;
     const delta=desired-cardCenter(r,j);
     if(Math.abs(delta)>0.5){Y[r][j]+=delta;n.style.top=Y[r][j]+'px'}
    });
   }
   // links: one shared trunk x per column pair
   const base=el.getBoundingClientRect();const out:{d:string;hot:boolean}[]=[];
   for(let r=0;r<data.length-1;r++){
    const cur=data[r].nodes.length,nxt=data[r+1].nodes.length;if(!cur||!nxt)continue;
    let x1=0,x2=0;
    data[r].nodes.forEach(n=>{const rc=n.querySelector('.wttx-match')?.getBoundingClientRect();if(rc)x1=Math.max(x1,rc.right-base.left)});
    data[r+1].nodes.forEach(n=>{const rc=n.querySelector('.wttx-match')?.getBoundingClientRect();if(rc){const l=rc.left-base.left;x2=x2?Math.min(x2,l):l}});
    const mx=(x1+x2)/2;
    data[r].nodes.forEach((n,i)=>{
     const t=Math.min(nxt-1,Math.floor(i*nxt/cur));
     const s=n.querySelector('.wttx-match')?.getBoundingClientRect();
     const d=data[r+1].nodes[t]?.querySelector('.wttx-match')?.getBoundingClientRect();
     if(!s||!d)return;
     const y1=s.top+s.height/2-base.top,y2=d.top+d.height/2-base.top;
     out.push({d:`M${(s.right-base.left).toFixed(1)},${y1.toFixed(1)}H${mx.toFixed(1)}V${y2.toFixed(1)}H${(d.left-base.left).toFixed(1)}`,hot:!!rounds[r].cards[i].hot});
    });
   }
   setPaths(out);setSize([el.scrollWidth,Math.max(el.scrollHeight,total+40)]);
  };
  const ro=new ResizeObserver(draw);ro.observe(el);draw();
  return ()=>ro.disconnect();
 },[rounds]);
 return <div className="wttx-bracket-scroll" tabIndex={0} role="region" aria-label="Scrollable knockout bracket">
  <div className="wttx-bracket-wrap" ref={wrap}>
   <svg className="wttx-links" width={size[0]} height={size[1]} aria-hidden="true">{paths.map((p,i)=><path key={i} d={p.d} pathLength={100} className={p.hot?'hot':undefined}/>)}</svg>
   <div className="competition-bracket wttx-bracket">{rounds.map((r,ri)=><div className={`competition-round wttx-bcol${activeRound===r.name?' active-round':''}`} id={`wttx-round-${r.name.replace(/\W+/g,'-')}`} key={r.name}><h4>{r.name}</h4><div className="wttx-bcol-matches">{r.cards.map((c,mi)=><div className="wttx-node" data-brk={`${ri}-${mi}`} key={c.key}>{c.node}</div>)}</div></div>)}</div>
  </div>
 </div>;
}
