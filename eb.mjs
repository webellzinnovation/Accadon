import { chromium } from 'playwright';
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005',{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(1600);
for(const el of await p.$$('button,[role=tab]')){const t=(await el.innerText().catch(()=>'')).trim();if(/^under-19 singles$/i.test(t)){await el.click();break}}
await p.waitForTimeout(1800);
await p.evaluate(()=>{const cs=[...document.querySelectorAll('.ds-match.is-final')];if(cs.length)cs[0].click()});
await p.waitForTimeout(1000);
console.log(JSON.stringify(await p.evaluate(()=>({eyebrow:document.querySelector('.msheet-eyebrow')?.textContent||null,status:document.querySelector('.msheet-status')?.textContent||null,ticks:[...document.querySelectorAll('.msheet-tick')].map(t=>t.textContent)}))));
await p.screenshot({path:'/downloads/fmt-final-1280.png'});
await b.close();
