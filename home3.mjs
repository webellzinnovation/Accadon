import { chromium } from 'playwright';
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/',{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(2600);
// the featured banner control at the top of the home page
const opened=await p.evaluate(()=>{
 const btn=[...document.querySelectorAll('button')].find(n=>/Table tennis.*:/.test((n.textContent||''))&&/✦/.test(n.textContent||''));
 if(!btn)return 'no banner button';
 btn.scrollIntoView({block:'center'});btn.click();
 return (btn.textContent||'').trim().slice(0,50);
});
await p.waitForTimeout(1300);
const info=await p.evaluate(()=>{
 const d=document.querySelector('dialog[open]');
 if(!d)return {open:false};
 const r=d.getBoundingClientRect();
 return {open:true,top:Math.round(r.top),left:Math.round(r.left),w:Math.round(r.width),h:Math.round(r.height),
  eyebrow:document.querySelector('.msheet-eyebrow')?.textContent||null,
  meta:document.querySelector('.msheet-metaline')?.textContent||null,
  status:document.querySelector('.msheet-status')?.textContent||null};
});
console.log('BANNER',opened,JSON.stringify(info));
await p.screenshot({path:'/downloads/v8-banner-1280.png'});
// a board card's sheet too
await p.keyboard.press('Escape');await p.waitForTimeout(600);
const opened2=await p.evaluate(()=>{
 const btn=[...document.querySelectorAll('button')].find(n=>(n.textContent||'').trim()==='Match sheet');
 if(!btn)return 'none';btn.scrollIntoView({block:'center'});btn.click();return 'ok';
});
await p.waitForTimeout(1200);
console.log('BOARD',opened2,JSON.stringify(await p.evaluate(()=>({eyebrow:document.querySelector('.msheet-eyebrow')?.textContent||null,meta:document.querySelector('.msheet-metaline')?.textContent||null,status:document.querySelector('.msheet-status')?.textContent||null}))));
await p.screenshot({path:'/downloads/v8-boardcard-1280.png'});
await b.close();
