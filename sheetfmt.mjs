import { chromium } from 'playwright';
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005',{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(1500);
for(const el of await p.$$('button,[role=tab]')){const t=(await el.innerText().catch(()=>'')).trim();if(/^under-19 singles$/i.test(t)){await el.click();break}}
await p.waitForTimeout(1600);
const card=await p.$('.ds-match');
console.log('bracket cards:',(await p.$$('.ds-match')).length);
if(card){await card.click();await p.waitForTimeout(900)}
const info=await p.evaluate(()=>{
  const s=document.querySelector('.msheet')||document.querySelector('dialog[open]');
  return {sheet:!!s,meta:document.querySelector('.msheet-metaline')?.textContent||null,
   title:document.querySelector('.msheet-title')?.textContent||null,
   text:(s?s.innerText:'').replace(/\n+/g,' | ').slice(0,320)};
});
console.log(JSON.stringify(info,null,1));
await p.screenshot({path:'/downloads/sheet-format-1280.png'});
await b.close();
