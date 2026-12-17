import { chromium } from 'playwright';
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(2600);
const clicked=await p.evaluate(()=>{
 const btn=[...document.querySelectorAll('button')].find(n=>(n.textContent||'').trim()==='Match sheet');
 if(!btn)return null;
 btn.scrollIntoView({block:'center'});
 btn.click();
 return (btn.closest('[class]')?.className||'').toString().slice(0,40);
});
await p.waitForTimeout(1200);
const info=await p.evaluate(()=>({
 eyebrow:document.querySelector('.msheet-eyebrow')?.textContent||null,
 meta:document.querySelector('.msheet-metaline')?.textContent||null,
 status:document.querySelector('.msheet-status')?.textContent||null,
 title:document.querySelector('.msheet-title')?.textContent||null
}));
console.log('CLICK',clicked,'SHEET',JSON.stringify(info));
await p.screenshot({path:'/downloads/v6-banner-1280.png'});
await b.close();
