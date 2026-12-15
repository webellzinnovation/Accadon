import {useState} from 'react';

/* Sponsor strip for the public page. Placement decides where it sits: header
   above the tabs, footer under the results, court beside the playing area. */
export function SponsorStrip({sponsors,where}:{sponsors:{id:string;name:string;url:string;logo:string|null;placement:string}[];where:'header'|'footer'|'court'}){
 const rows=sponsors.filter(s=>s.placement===where);
 if(!rows.length)return null;
 return <div className={'pub-sponsors is-'+where} aria-label={where==='header'?'Sponsors':where==='footer'?'Sponsors':'Court sponsors'}>
  <span className="pub-sponsors-label">{where==='court'?'Court partners':'Sponsored by'}</span>
  <ul>{rows.map(s=>{
   const body=<>{s.logo?<img src={s.logo} alt={s.name}/>:<b>{s.name}</b>}</>;
   return <li key={s.id}>{s.url?<a href={s.url} target="_blank" rel="noreferrer noopener" aria-label={s.name}>{body}</a>:<span>{body}</span>}</li>;
  })}</ul>
 </div>;
}
