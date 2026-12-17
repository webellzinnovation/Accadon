import { chromium } from 'playwright';
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005',{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(1800);
for(const el of await p.$$('button,[role=tab]')){const t=(await el.innerText().catch(()=>'')).trim();if(/^under-19 singles$/i.test(t)){await el.click();break}}
await p.waitForTimeout(2000);
const page=await p.evaluate(()=>({
  championLine:[...document.querySelectorAll('p,div,span')].map(n=>n.textContent||'').filter(t=>/champion/i.test(t)&&t.length<120).slice(0,4),
  finalCard:[...document.querySelectorAll('.ds-match.is-final')].map(n=>(n.innerText||'').replace(/\n+/g,' | ').slice(0,160)),
  build:document.querySelector('script[src*="index-"]')?.getAttribute('src')||null
}));
console.log('PAGE',JSON.stringify(page));
await p.evaluate(()=>window.scrollTo(0,0));
await p.screenshot({path:'/downloads/v3-page-1280.png'});
await p.evaluate(()=>{const c=document.querySelector('.ds-match.is-final');if(c)window.scrollTo(0,c.getBoundingClientRect().top+window.scrollY-220)});
await p.waitForTimeout(500);
await p.screenshot({path:'/downloads/v3-finalcol-1280.png'});
await p.evaluate(()=>{const cs=[...document.querySelectorAll('.ds-match.is-final')];if(cs.length)cs[0].click()});
await p.waitForTimeout(1000);
console.log('SHEET',JSON.stringify(await p.evaluate(()=>({eyebrow:document.querySelector('.msheet-eyebrow')?.textContent||null,status:document.querySelector('.msheet-status')?.textContent||null,ticks:[...document.querySelectorAll('.msheet-tick')].map(t=>t.textContent),meta:document.querySelector('.msheet-metaline')?.textContent||null}))));
await p.screenshot({path:'/downloads/v3-sheet-1280.png'});
await b.close();
