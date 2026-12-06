import {useEffect,type RefObject} from 'react';

/* Text reveal (decode): headings resolve from scrambled glyphs, left to right.
   Off under prefers-reduced-motion (final text renders instantly). */
const GLYPHS='ABCDEFGHJKMNPQRSTUVWXYZ0123456789#/';
export function decodeText(el:HTMLElement,delay=0){
 const final=el.dataset.final??el.textContent??'';
 el.dataset.final=final;
 if(typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches){el.textContent=final;return}
 const perChar=Math.min(36,Math.max(16,600/Math.max(final.length,1)));
 const t0=performance.now()+delay;
 (function frame(now:number){
  if(now<t0){requestAnimationFrame(frame);return}
  const t=now-t0;let out='',settled=true;
  for(let i=0;i<final.length;i++){
   const ch=final[i];
   if(ch===' '){out+=' ';continue}
   if(t>=i*perChar+140)out+=ch;
   else{settled=false;out+=GLYPHS[(Math.random()*GLYPHS.length)|0]}
  }
  el.textContent=out;
  if(!settled)requestAnimationFrame(frame);
 })(performance.now());
}

/* Decode the workspace page heading and list headings whenever the view (or
   loading state) changes - the "text reveal on every page load" pattern. */
export function usePageReveal(root:RefObject<HTMLElement|null>,key:unknown){
 useEffect(()=>{
  const base=root.current;if(!base)return;
  if(typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const els=base.querySelectorAll('.live-page-heading h1,.live-list-heading h2');
  els.forEach((el,i)=>{const h=el as HTMLElement;h.dataset.final=h.textContent||'';decodeText(h,140+i*90)});
 },[key]);
}
