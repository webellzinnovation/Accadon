import { chromium } from 'playwright';
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005',{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(1800);
for(const el of await p.$$('button,[role=tab]')){const t=(await el.innerText().catch(()=>'')).trim();if(/^under-19 singles$/i.test(t)){await el.click();break}}
await p.waitForTimeout(2200);
await p.evaluate(()=>{const sc=document.querySelector('.ds-draw-scroll');if(sc)sc.scrollLeft=sc.scrollWidth;const panel=document.querySelector('.br-panel');if(panel)window.scrollTo(0,panel.getBoundingClientRect().top+window.scrollY-90)});
await p.waitForTimeout(700);await p.evaluate(()=>{const c=document.querySelector(".ds-match.is-final");if(c)window.scrollTo(0,c.getBoundingClientRect().top+window.scrollY-260)});await p.waitForTimeout(400);
const txt=await p.evaluate(()=>{const c=document.querySelector('.ds-match.is-final');return c?(c.innerText||'').replace(/\n+/g,' | '):null});
console.log('FINALCARD',txt);
await p.screenshot({path:'/downloads/v5-finalcol-1280.png'});
await b.close();
