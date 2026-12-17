import './public-draw.css';
import {useEffect,useRef,useState} from 'react';

/* The public draw, built from the design page's own markup: ds-bracket,
   ds-bracket-col, ds-pair, ds-match, ds-match-row, ds-loc, ds-match-score,
   ds-match-note, td-chip, td-crest, td-final-head, and the ds-wires SVG layer.
   The styles come from src/public-draw.css, copied from docs/design-page.html. */
export type DrawMatch={round:number;position:number;status:string;score_a:number|null;score_b:number|null;
 sets:{a:number;b:number}[]|null;result_type:string;scheduled_at:string|null;court:string;group_label:string|null;
 player_a_name:string|null;player_b_name:string|null;winner_name:string|null;
 player_a_academy?:string|null;player_a_city?:string|null;player_b_academy?:string|null;player_b_city?:string|null};
type Round={name:string;cards:DrawMatch[]};

const stateOf=(m:DrawMatch)=>m.status==='completed'?'done':m.status==='bye'?'done':'todo';
const chip=(m:DrawMatch)=>m.status==='completed'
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
const loc=(name:string|null,academy?:string|null,city?:string|null)=>{
 const bits=[academy,city].filter(Boolean);
 return name&&bits.length?`(${bits.join(', ')})`:'';
};

function Row({m,side}:{m:DrawMatch;side:'a'|'b'}){
 const name=side==='a'?m.player_a_name:m.player_b_name;
 const score=side==='a'?m.score_a:m.score_b;
 const acad=side==='a'?m.player_a_academy:m.player_b_academy;
 const city=side==='a'?m.player_a_city:m.player_b_city;
 const win=!!m.winner_name&&m.winner_name===name;
 const sub=loc(name,acad,city);
 return <div className={`ds-match-row${win?' is-win':''}`}>
  <b>{name||(side==='b'&&m.status==='bye'?'Bye':'To be decided')}</b>
  {sub?<i className="ds-loc">{sub}</i>:null}
  <span className="ds-match-score">{score??'—'}</span>
 </div>;
}

function Card({m,into,isFinal}:{m:DrawMatch;into:string;isFinal:boolean}){
 return <a className={`ds-match ds-match--link is-${stateOf(m)}${isFinal?' is-final':''}`} href="#">
  {isFinal&&<span className="td-crest" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}trophy-winner.png`} alt=""/></span>}
  {isFinal&&<p className="td-final-head">Final</p>}
  <Row m={m} side="a"/>
  <Row m={m} side="b"/>
  <p className="ds-match-note"><span className="ds-nl">{when(m)}</span>{chip(m)}</p>
  {into?<p className="ds-into">{into} <span className="ds-mcentre">match centre</span></p>:null}
 </a>;
}

export function PublicDraw({rounds}:{rounds:Round[]}){
 const wrap=useRef<HTMLDivElement>(null);
 const [wires,setWires]=useState<string[]>([]);
 useEffect(()=>{
  const el=wrap.current;if(!el)return;
  const draw=()=>{
   const base=el.getBoundingClientRect();
   const cols=[...el.querySelectorAll<HTMLElement>('.ds-bracket-col')];
   const paths:{d:string;done:boolean}[]=[];
   for(let c=0;c<cols.length-1;c++){
    const cards=[...cols[c].querySelectorAll<HTMLElement>('.ds-match')];
    const parents=[...cols[c+1].querySelectorAll<HTMLElement>('.ds-match')];
    if(!cards.length||!parents.length)continue;
    const busX=cards[0].getBoundingClientRect().right-base.left+
      (parents[0].getBoundingClientRect().left-cards[0].getBoundingClientRect().right)/2;
    const byParent=new Map<number,HTMLElement[]>();
    cards.forEach((card,i)=>{const p=Math.min(parents.length-1,Math.floor(i*parents.length/cards.length));
      byParent.set(p,[...(byParent.get(p)||[]),card])});
    byParent.forEach((kids,pi)=>{
     const parent=parents[pi];const pr=parent.getBoundingClientRect();
     const ys=kids.map(k=>{const r=k.getBoundingClientRect();return r.top+r.height/2-base.top});
     const done=kids.every(k=>k.classList.contains('is-done'));
     kids.forEach((k,i)=>{const r=k.getBoundingClientRect();
      paths.push({d:`M${(r.right-base.left).toFixed(1)},${ys[i].toFixed(1)}H${busX.toFixed(1)}`,done})});
     const midY=ys.reduce((a,b)=>a+b,0)/ys.length;
     paths.push({d:`M${busX.toFixed(1)},${Math.min(...ys).toFixed(1)}V${Math.max(...ys).toFixed(1)}`,done});
     paths.push({d:`M${busX.toFixed(1)},${midY.toFixed(1)}H${(pr.left-base.left).toFixed(1)}`,done});
    });
   }
   setWires(paths as unknown as string[]);
  };
  draw();const ro=new ResizeObserver(draw);ro.observe(el);return()=>ro.disconnect();
 },[rounds]);
 const w=(wires as unknown as {d:string;done:boolean}[]);
 return <div className="dp pub-draw td-panel" ref={wrap}>
  <div className="ds-bracket" style={{['--dp-cols' as string]:rounds.length}}>
   <svg className="ds-wires" aria-hidden="true" focusable="false">{w.map((p,i)=><path key={i} d={p.d} className={p.done?'is-done':undefined}/>)}</svg>
   {rounds.map((r,ri)=>{
    const pairs:DrawMatch[][]=[];
    for(let i=0;i<r.cards.length;i+=2)pairs.push(r.cards.slice(i,i+2));
    const isLast=ri===rounds.length-1;
    return <div className="ds-bracket-col" key={r.name}>
     {pairs.map((pair,pi)=><div className={`ds-pair${ri===0?' is-path':''}`} key={pi}>
      {pair.map((m,mi)=><Card key={`${m.round}-${m.position}`} m={m} isFinal={isLast&&r.cards.length===1}
        into={isLast?'':(rounds[ri+1]?.cards.length===1?'into the final':`into ${rounds[ri+1]?.name.toLowerCase()||'the next round'} ${pi+1}`)}/>)}
     </div>)}
    </div>;
   })}
  </div>
 </div>;
}
