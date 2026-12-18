import './public-draw.css';
import {formatState} from './MatchSheet';
import {useEffect,useRef,useState,type ReactNode} from 'react';

/* The public draw, built from the design page's own markup: ds-bracket,
   ds-bracket-col, ds-pair, ds-match, ds-match-row, ds-loc, ds-match-score,
   ds-match-note, td-chip, td-crest, td-final-head, and the ds-wires SVG layer.
   The styles come from src/public-draw.css, copied from docs/design-page.html. */
export type DrawMatch={round:number;position:number;status:string;score_a:number|null;score_b:number|null;
 sets:{a:number;b:number}[]|null;result_type:string;scheduled_at:string|null;court:string;group_label:string|null;
 player_a_name:string|null;player_b_name:string|null;winner_name:string|null;
 player_a_academy?:string|null;player_a_city?:string|null;player_a_state?:string|null;player_b_academy?:string|null;player_b_city?:string|null;player_b_state?:string|null};
type Round={name:string;cards:DrawMatch[]};

const stateOf=(m:DrawMatch)=>m.status==='completed'?'done':m.status==='bye'?'done':'todo';
const chip=(m:DrawMatch,bestOf?:number|null)=>formatState(m,bestOf)==='live'
 ? <span className="td-chip td-chip--todo"><i/>Live</span>
 : formatState(m,bestOf)==='full-time'
 ? <span className="td-chip td-chip--done"><i/>Done</span>
 : m.status==='bye' ? <span className="td-chip td-chip--done"><i/>Bye</span>
 : m.status==='scheduled' ? <span className="td-chip td-chip--todo">To play</span>
 : <span className="td-chip td-chip--todo">{m.status}</span>;
const when=(m:DrawMatch)=>{
 if(!m.scheduled_at&&!m.court)return '';
 const d=m.scheduled_at?new Date(m.scheduled_at):null;
 const day=d?d.toLocaleString(undefined,{weekday:'short',day:'numeric',month:'short'}):'';
 const time=d?d.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}):'';
 return [day,time,m.court].filter(Boolean).join(' · ');
};
const loc=(name:string|null,academy?:string|null,city?:string|null,state?:string|null)=>{
 const bits=[academy,city,state].filter(Boolean);
 return name&&bits.length?`(${bits.join(', ')})`:'';
};

/* games won, always. A record with sets is counted set by set; a record with a
   single score past the best-of-five ceiling is one game, so it is 1 and 0. */
function gamesOf(m:DrawMatch):{a:number|null;b:number|null}{
 const sets=(m.sets||[]);
 if(sets.length){let a=0,b=0;for(const st of sets){if(st.a>st.b)a++;else if(st.b>st.a)b++;}return {a,b};}
 const sa=m.score_a??null, sb=m.score_b??null;
 if(sa===null||sb===null)return {a:sa,b:sb};
 if(Math.max(sa,sb)>7)return {a:sa>sb?1:0,b:sb>sa?1:0};
 return {a:sa,b:sb};
}

function Row({m,side}:{m:DrawMatch;side:'a'|'b'}){
 const name=side==='a'?m.player_a_name:m.player_b_name;
 const score=side==='a'?m.score_a:m.score_b;
 const acad=side==='a'?m.player_a_academy:m.player_b_academy;
 const city=side==='a'?m.player_a_city:m.player_b_city;
 const state=side==='a'?m.player_a_state:m.player_b_state;
 const win=!!m.winner_name&&m.winner_name===name;
 const games=gamesOf(m);
 const sub=loc(name,acad,city,state);
 return <div className={`ds-match-row${win?' is-win':''}`}>
  <b>{name||(side==='b'&&m.status==='bye'?'Bye':'To be decided')}</b>
  {sub?<i className="ds-loc">{sub}</i>:null}
  <span className="ds-match-score">{games[side]??'—'}</span>
 </div>;
}

function Card({m,into,isFinal,next,onOpen,crest,note,bestOf}:{m:DrawMatch;into:string;isFinal:boolean;next:boolean;onOpen?:(m:DrawMatch)=>void;crest:boolean;note?:ReactNode;bestOf?:number|null}){
 /* the same three states the sheet uses, from the same helper */
 const fs=formatState(m,bestOf);
 const state=m.status==='bye'||fs==='full-time'?'is-done':fs==='live'||next?'is-live':'';
 const crowned=isFinal&&fs==='full-time'&&!!m.winner_name;
 /* A card that opens the sheet is a link that cancels its own navigation; a card
    with nothing behind it is a plain block, never href="#", which would scroll
    the page to the top and read as a reload. */
 if(!onOpen)return <div className={`ds-match ${state}${isFinal?' is-final':''}`}>
  {isFinal&&<div className="td-final-row">{crest&&<span className={`td-crest${crowned?' is-won':' is-dormant'}`} aria-hidden="true"><img src={`${import.meta.env.BASE_URL}trophy-winner.png`} alt=""/>{crowned?<span className="td-glit">{[0,1,2,3,4,5,6,7].map(i=><i key={i} style={{'--s':`${2+(i%3)}px`,'--c':['#b64c24','#d9d64a','#302044'][i%3],'--d':`${2.4+(i%4)*0.5}s`,'--dl':`${(i*0.32).toFixed(2)}s`,'--x':`${8+i*11}%`} as React.CSSProperties}/>)}</span>:null}</span>}<p className="td-final-head">Final{crowned?` · Champion ${m.winner_name}`:''}</p></div>}
  <Row m={m} side="a"/>
  <Row m={m} side="b"/>
  <p className="ds-match-note">{when(m)?<span className="ds-nl">{when(m)}</span>:null}{note??chip(m,bestOf)}</p>
  {into?<p className="ds-into">{into} <span className="ds-mcentre">match centre</span></p>:null}
 </div>;
 return <a className={`ds-match ds-match--link ${state}${isFinal?' is-final':''}`} href="#" onClick={e=>{e.preventDefault();onOpen(m)}}>
  {isFinal&&<div className="td-final-row">{crest&&<span className={`td-crest${crowned?' is-won':' is-dormant'}`} aria-hidden="true"><img src={`${import.meta.env.BASE_URL}trophy-winner.png`} alt=""/>{crowned?<span className="td-glit">{[0,1,2,3,4,5,6,7].map(i=><i key={i} style={{'--s':`${2+(i%3)}px`,'--c':['#b64c24','#d9d64a','#302044'][i%3],'--d':`${2.4+(i%4)*0.5}s`,'--dl':`${(i*0.32).toFixed(2)}s`,'--x':`${8+i*11}%`} as React.CSSProperties}/>)}</span>:null}</span>}<p className="td-final-head">Final{crowned?` · Champion ${m.winner_name}`:''}</p></div>}
  <Row m={m} side="a"/>
  <Row m={m} side="b"/>
  <p className="ds-match-note">{when(m)?<span className="ds-nl">{when(m)}</span>:null}{note??(next&&formatState(m,bestOf)!=='full-time'?<span className="td-live"><i/>Next</span>:chip(m,bestOf))}</p>
  {into?<p className="ds-into">{into} <span className="ds-mcentre">match centre</span></p>:null}
 </a>;
}

export function PublicDraw({rounds,onOpenMatch,finalCrest=true,stateNote,bestOf}:{rounds:Round[];onOpenMatch?:(m:DrawMatch)=>void;finalCrest?:boolean;stateNote?:(m:DrawMatch)=>ReactNode;bestOf?:number|null}){
 const wrap=useRef<HTMLDivElement>(null);
 /* the card that is up next, or on court now, is the one the design page rings:
   the earliest match that has not finished */
 const all=rounds.flatMap(r=>r.cards);
 /* the phone shows one round at a time, picked from the round chips; the tree,
    its wires and the sideways drag stay for the wide layout */
 const [round,setRound]=useState(0);
 const nextMatch=all.find(m=>m.status==='live')||all.find(m=>m.status==='scheduled')||null;
 useEffect(()=>{
  const root=wrap.current;if(!root)return;
  /* The connector layer is the design page's own code, ported as it stands: read
     the card boxes, draw one path per child card from that card's right edge to
     the parent card's edge, snap every coordinate to a half pixel so the line is
     crisp, and mark the path is-done when the tie it leaves is finished. */
  const NS='http://www.w3.org/2000/svg';
  const snap=(v:number)=>Math.round(v)+0.5;
  const line=(svg:SVGElement,d:string,done:boolean)=>{const p=document.createElementNS(NS,'path');p.setAttribute('d',d);if(done)p.setAttribute('class','is-done');svg.appendChild(p)};
  const cardsOf=(el:Element)=>[...el.querySelectorAll(':scope > .ds-match')] as HTMLElement[];
  const pairsIn=(col:Element)=>[...col.querySelectorAll(':scope > .ds-pair')] as HTMLElement[];
  const midOf=(cards:HTMLElement[])=>{const ys=cards.map(c=>{const r=c.getBoundingClientRect();return r.top+r.height/2});return ys.reduce((a,b)=>a+b,0)/ys.length};
  const drawOne=(br:HTMLElement)=>{
   const svg=br.querySelector<SVGSVGElement>('.ds-wires');if(!svg)return;
   const B=br.getBoundingClientRect();
   svg.setAttribute('viewBox','0 0 '+B.width+' '+B.height);
   while(svg.firstChild)svg.removeChild(svg.firstChild);
   const specs:[string,boolean][]=[];
   const cols=[...br.children].filter(c=>c.classList.contains('ds-bracket-col')) as HTMLElement[];
   if(cols.length<2)return;
   const lefts=cols.map(c=>Math.round(c.getBoundingClientRect().left));
   /* clear first: a stale centring offset from a wide layout would otherwise
      survive into a layout where the columns are stacked or hidden */
   br.querySelectorAll<HTMLElement>('.ds-match').forEach(c=>{c.style.transform=''});
   if(new Set(lefts).size<2)return;                      /* stacked: nothing paints */
   if(window.innerWidth<560)return;                      /* one round on screen: no centring, no wires */
   /* a parent card sits on the centre of the pair it comes from */
   for(let ci=1;ci<cols.length;ci++){
    const kids=pairsIn(cols[ci-1]);
    const par=[...cols[ci].querySelectorAll<HTMLElement>(':scope > .ds-match'),
               ...cols[ci].querySelectorAll<HTMLElement>(':scope > .ds-pair > .ds-match')];
    for(let k=0;k<kids.length;k++){
     const kc=cardsOf(kids[k]);if(kc.length<2)continue;
     const parent=par.length===kids.length?par[k]:par[0];if(!parent)continue;
     let d=midOf(kc)-midOf([parent]);
     /* on a phone the first round makes the board tall, and centring a lone final
        card against the middle of it left the panel showing a screen of empty
        space. The final stays at the top of its column there; the wires are drawn
        from the card's box afterwards, so they still land on it. */
     if(Math.abs(d)>0.5)parent.style.transform='translateY('+d.toFixed(2)+'px)';
    }
   }
   for(let i=0;i<cols.length-1;i++){
    const childCol=cols[i],parentCol=cols[i+1];
    const cr=childCol.getBoundingClientRect(),pr=parentCol.getBoundingClientRect();
    let units=pairsIn(childCol);if(!units.length)units=[childCol];
    const parents=[...parentCol.querySelectorAll<HTMLElement>(':scope > .ds-match'),
                   ...parentCol.querySelectorAll<HTMLElement>(':scope > .ds-pair > .ds-match')];
    if(!parents.length)continue;
    const beside=pr.left>cr.left+1;
    for(let u=0;u<units.length;u++){
     const cards=cardsOf(units[u]);if(cards.length<2)continue;
     const parent=parents.length===units.length?parents[u]:parents[0];if(!parent)continue;
     const pR=parent.getBoundingClientRect();
     const a=cards[0].getBoundingClientRect(),b=cards[1].getBoundingClientRect();
     const y1=a.top+a.height/2-B.top,y2=b.top+b.height/2-B.top;
     const x0=Math.max(a.right,b.right)-B.left;
     const midY=(y1+y2)/2;
     const pcy=pR.top+pR.height/2-B.top;
     const ys:[[number,boolean],[number,boolean]]=[[y1,cards[0].classList.contains('is-done')],[y2,cards[1].classList.contains('is-done')]];
     if(beside){
      const busX=(cr.right+pr.left)/2-B.left;
      ys.forEach(p=>specs.push(['M'+x0+' '+snap(p[0])+'H'+snap(busX)+'V'+snap(pcy)+'H'+(pR.left-B.left),p[1]]));
     }else{
      const busX2=(cr.right+pr.left)/2-B.left;
      const cx=(pR.left+pR.right)/2-B.left;
      ys.forEach(p=>specs.push(['M'+x0+' '+snap(p[0])+'H'+snap(busX2)+'V'+snap(midY)+'H'+snap(cx)+'V'+(pR.top-B.top),p[1]]));
     }
    }
   }
   specs.filter(x=>!x[1]).forEach(x=>line(svg,x[0],false));
   specs.filter(x=>x[1]).forEach(x=>line(svg,x[0],true));
  };
  const drawAll=()=>{root.querySelectorAll<HTMLElement>('.ds-bracket').forEach(drawOne)};
  const sc=root.querySelector<HTMLElement>('.ds-draw-scroll');
  const home=()=>{if(sc)sc.scrollLeft=0};
  home();drawAll();
  const ro=new ResizeObserver(drawAll);ro.observe(root);
  const again=()=>{drawAll();home();setTimeout(drawAll,80)};
  root.addEventListener('animationend',again);
  const t=setTimeout(again,320);
  document.fonts?.ready.then(again).catch(()=>{});
  return()=>{ro.disconnect();root.removeEventListener('animationend',again);clearTimeout(t)};
 },[rounds,round]);
 return <div className="dp pub-draw" ref={wrap}>
  <p className="ds-draw-hint">Swipe to see the full draw</p>
  <div className="ds-round-chips" role="tablist" aria-label="Rounds">{rounds.map((r,ri)=><button key={r.name} type="button" role="tab" aria-selected={ri===round} onClick={()=>setRound(ri)}>{r.name}</button>)}</div>
  {/* the round labels live inside the scroller, above their own columns, so they
      travel with the column they name instead of sitting still over it */}
  <div className="br-panel"><div className="ds-draw-scroll"><div className="td-heads" style={{['--dp-cols' as string]:rounds.length}}>{rounds.map(r=><p className="td-colhead" key={r.name}>{r.name}</p>)}</div><div className="ds-bracket" style={{['--dp-cols' as string]:rounds.length}}>
   <svg className="ds-wires" aria-hidden="true" focusable="false"/>
   {rounds.map((r,ri)=>{
    const pairs:DrawMatch[][]=[];
    for(let i=0;i<r.cards.length;i+=2)pairs.push(r.cards.slice(i,i+2));
    const isLast=ri===rounds.length-1;
    return <div className="ds-bracket-col" key={r.name} data-on={ri===round?1:0}>
     {pairs.map((pair,pi)=><div className={`ds-pair${ri===0?' is-path':''}`} key={pi}>
      {pair.map((m)=><Card key={`${m.round}-${m.position}`} m={m} isFinal={isLast&&r.cards.length===1} next={m===nextMatch} onOpen={onOpenMatch} crest={finalCrest} note={stateNote?.(m)} bestOf={bestOf}
        into={isLast?'':(rounds[ri+1]?.cards.length===1?'into the final':`into ${rounds[ri+1]?.name.toLowerCase()||'the next round'} ${pi+1}`)}/>)}
     </div>)}
    </div>;
   })}
  </div></div></div>
 </div>;
}
