import { chromium } from 'playwright';
const URL='https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b=await chromium.launch();
// desktop menu open
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto(URL,{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(2000);
const t=await p.$('.login-menu-trigger'); if(t) await t.click();
await p.waitForTimeout(600);
console.log('MENU',JSON.stringify(await p.evaluate(()=>{const pn=document.querySelector('.login-menu-panel');const a=pn?.querySelector('a');return {panel:pn?{t:Math.round(pn.getBoundingClientRect().top),l:Math.round(pn.getBoundingClientRect().left),r:Math.round(pn.getBoundingClientRect().right),h:Math.round(pn.getBoundingClientRect().height)}:null,firstRow:a?{h:Math.round(a.getBoundingClientRect().height),txt:(a.textContent||'').trim()}:null}})));
await p.screenshot({path:'/downloads/n2-desktop-open.png'});
await p.close();
// phone final card
const q=await b.newPage({viewport:{width:390,height:900}});
await q.goto(URL,{waitUntil:'networkidle',timeout:90000});
await q.waitForTimeout(2400);
for(const el of await q.$$('button,[role=tab]')){const x=(await el.innerText().catch(()=>'')).trim();if(/^under-19 singles$/i.test(x)){await el.click();break}}
await q.waitForTimeout(2000);
await q.evaluate(()=>{const cs=[...document.querySelectorAll('.ds-round-chips button')];const f=cs.find(c=>(c.textContent||'').trim().toLowerCase()==='final');if(f)f.click()});
await q.waitForTimeout(1000);
const box=await q.evaluate(()=>{const c=document.querySelector('.ds-match.is-final');if(!c)return null;const r=c.getBoundingClientRect();return {top:Math.round(r.top+window.scrollY),h:Math.round(r.height)}});
await q.evaluate((top)=>window.scrollTo(0,Math.max(0,top-120)),box?box.top:0);
await q.waitForTimeout(600);
console.log('PHONEBOX',JSON.stringify(box));
await q.screenshot({path:'/downloads/n2-390-final.png'});
await b.close();
