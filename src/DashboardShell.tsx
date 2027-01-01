import type {ReactNode} from 'react';

/* ONE dashboard structure for every signed-in Accadon page.
   Layout concept follows the owner's Crextio references (People / Salary /
   Welcome / Hello Valentina): title, summary progress bar + key stats,
   filters/search/Add, clean list rows with status pills and a highlighted
   row, left list / centre summary / right detail panels, stats below.
   Theme is Accadon's own only: cream grid, ink, rust, lime sparingly.
   Landing page does not use this shell and is unchanged. */

export type DashStat={label:string;value:string|number;hint?:string};
export type DashSegment={label:string;value:number;tone:'ink'|'rust'|'lime'|'soft'};

export function DashSummary({segments,stats}:{segments:DashSegment[];stats:DashStat[]}){
 const total=Math.max(1,segments.reduce((a,s)=>a+Math.max(0,s.value),0));
 return <section className="ds-summary" aria-label="Summary">
  <div className="ds-summary-main">
   <div className="ds-seg-labels">{segments.map(s=><span key={s.label}>{s.label}</span>)}</div>
   <div className="ds-seg-bar" role="img" aria-label={segments.map(s=>`${s.label} ${s.value}`).join(', ')}>
    {segments.map(s=>{const pct=Math.round(Math.max(0,s.value)/total*100);return <span key={s.label} className={'ds-seg ds-seg-'+s.tone} style={{flexGrow:Math.max(0,s.value)||0.001}}>{pct>=8?`${pct}%`:''}</span>})}
   </div>
  </div>
  <div className="ds-stats">{stats.map(s=><article key={s.label} className="ds-stat"><small>{s.label}</small><strong>{s.value}</strong>{s.hint&&<span>{s.hint}</span>}</article>)}</div>
 </section>;
}

export function DashPanel({title,action,children,className}:{title:string;action?:ReactNode;children:ReactNode;className?:string}){
 return <section className={'ds-panel'+(className?' '+className:'')}><header><h3>{title}</h3>{action}</header>{children}</section>;
}

export function DashProgress({value}:{value:number}){
 const pct=Math.max(0,Math.min(100,Math.round(value)));
 return <span className="ds-progress" role="img" aria-label={`${pct}%`}><i style={{width:pct+'%'}}/></span>;
}
