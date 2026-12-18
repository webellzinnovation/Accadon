import { chromium } from 'playwright';
const b=await chromium.launch();
const q=await b.newPage({viewport:{width:390,height:900}});
await q.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005',{waitUntil:'networkidle',timeout:90000});
await q.waitForTimeout(2500);
for(const el of await q.$$('button,[role=tab]')){const t=(await el.innerText().catch(()=>'')).trim();if(/^under-19 singles$/i.test(t)){await el.click();break}}
await q.waitForTimeout(2200);
const chips=await q.evaluate(()=>[...document.querySelectorAll('.ds-round-chips button')].map(c=>c.textContent));
console.log('CHIPS',JSON.stringify(chips));
await q.evaluate(()=>{const cs=[...document.querySelectorAll('.ds-round-chips button')];const f=cs.find(c=>/final/i.test(c.textContent||''));if(f)f.click()});
await q.waitForTimeout(900);
const m=await q.evaluate(()=>{
 const c=document.querySelector('.ds-match.is-final');const crest=document.querySelector('.td-crest');
 const r=c?c.getBoundingClientRect():null;
 return {cardVisible:!!r&&r.width>0,crestW:crest?Math.round(crest.getBoundingClientRect().width):null,crestH:crest?Math.round(crest.getBoundingClientRect().height):null,cls:crest?crest.className:null,on:document.querySelector('.ds-round-chips button[aria-selected="true"]')?.textContent};
});
console.log('PHONE',JSON.stringify(m));
await q.evaluate(()=>{const c=document.querySelector('.ds-match.is-final');if(c)window.scrollTo(0,c.getBoundingClientRect().top+window.scrollY-140)});
await q.waitForTimeout(400);
await q.screenshot({path:'/downloads/t1-390-live.png'});
await b.close();
