import {useState} from 'react';

/* One avatar for every profile surface. A real upload wins; until then the
   account shows a portrait committed in the repo, chosen deterministically from
   the name, so no profile ever renders as an empty circle in the demo. */
const PORTRAITS=['owner','coach','parent','player'];
export const portraitFor=(seed:string)=>'/portraits/portrait-'+PORTRAITS[Math.abs([...(seed||'a')].reduce((a,c)=>a+c.charCodeAt(0),0))%PORTRAITS.length]+'.jpg';
export const initials=(n:string)=>n.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'A';

export function Avatar({name,photo,size=40,className=''}:{name:string;photo?:string|null;size?:number;className?:string}){
 const [failed,setFailed]=useState(false);
 const src=photo||portraitFor(name);
 return <span className={'dx-avatar '+className} style={{width:size,height:size,flexBasis:size}}>
  {failed?initials(name):<img src={src} alt="" loading="lazy" onError={()=>setFailed(true)}/>}
 </span>;
}
