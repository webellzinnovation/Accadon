import {useState} from 'react';

/* One avatar for every profile surface. A real upload wins; until then the
   account shows a portrait committed in the repo, chosen deterministically from
   the name, so no profile ever renders as an empty circle in the demo. */
const POOLS={any:['owner','coach','parent','player'],male:['coach','player'],female:['owner','parent']};
const hash=(seed:string)=>Math.abs([...(seed||'a')].reduce((a,c)=>a+c.charCodeAt(0),0));
/* Pick within the person's own gender where we know it, so a name never carries
   a face that does not match the record. */
export const portraitFor=(seed:string,gender?:string|null)=>{
 const pool=gender==='male'?POOLS.male:gender==='female'?POOLS.female:POOLS.any;
 return '/portraits/portrait-'+pool[hash(seed)%pool.length]+'.jpg';
};
export const initials=(n:string)=>n.trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'A';

export function Avatar({name,photo,size=40,gender,className=''}:{name:string;photo?:string|null;size?:number;gender?:string|null;className?:string}){
 const [failed,setFailed]=useState(false);
 const src=photo||portraitFor(name,gender);
 return <span className={'dx-avatar '+className} style={{width:size,height:size,flexBasis:size}}>
  {failed?initials(name):<img src={src} alt="" loading="lazy" onError={()=>setFailed(true)}/>}
 </span>;
}
