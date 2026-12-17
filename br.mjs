import {chromium} from 'playwright';
const url='https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b=await chromium.launch();
for(const [w,h] of [[1280,900],[390,844]]){
 const p=await b.newPage({viewport:{width:w,height:h}});
 await p.goto(url,{waitUntil:'networkidle'});await p.waitForTimeout(2500);
 // open the Draw view if a tab exists
 await p.evaluate(()=>{const btn=[...document.querySelectorAll('button')].find(b=>/^draw$/i.test(b.textContent.trim()));if(btn)btn.click()});
 await p.waitForTimeout(1200);
 const info=await p.evaluate(()=>{
  const br=document.querySelector('.ds-bracket');
  if(!br)return {none:true};
  const cols=[...br.querySelectorAll('.ds-bracket-col')].map(c=>({n:c.children.length,rect:c.getBoundingClientRect().toJSON(),display:getComputedStyle(c).display,gridColumn:getComputedStyle(c).gridColumn}));
  const cards=[...br.querySelectorAll('a')].map(a=>{const r=a.getBoundingClientRect();const s=getComputedStyle(a);
   return {t:(a.innerText||'').replace(/\n+/g,'|').slice(0,60),x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),border:s.borderColor,bw:s.borderWidth,radius:s.borderRadius,bg:s.backgroundColor,shadow:s.boxShadow.slice(0,40)};});
  const over=[];
  for(let i=0;i<cards.length;i++)for(let j=i+1;j<cards.length;j++){const a=cards[i],c=cards[j];
   const ix=Math.min(a.x+a.w,c.x+c.w)-Math.max(a.x,c.x);const iy=Math.min(a.y+a.h,c.y+c.h)-Math.max(a.y,c.y);
   if(ix>1&&iy>1)over.push([a.t.slice(0,24),c.t.slice(0,24),ix,iy]);}
  const doc={sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth};
  return {cols:cols.slice(0,4),cards:cards.slice(0,8),over:over.slice(0,6),doc,brRect:br.getBoundingClientRect().toJSON(),brSw:br.scrollWidth,brCw:br.clientWidth};
 });
 console.log(w,JSON.stringify(info,null,1).slice(0,2600));
 await p.screenshot({path:`/downloads/br-live-${w}.png`,fullPage:false});
 await p.close();
}
await b.close();
