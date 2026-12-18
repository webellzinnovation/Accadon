import { chromium } from 'playwright';
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/#/app',{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(1800);
const trig=await p.$('.login-menu-trigger'); if(trig) await trig.click();
await p.waitForTimeout(600);
console.log('DROP',JSON.stringify(await p.evaluate(()=>{
 const r=n=>{const b=n.getBoundingClientRect();return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),rr:Math.round(b.right)}};
 const pn=document.querySelector('.login-menu-panel'),tg=document.querySelector('.login-menu-trigger');
 return {panel:pn?{...r(pn),pos:getComputedStyle(pn).position}:null,trigger:tg?r(tg):null,
  items:pn?[...pn.querySelectorAll('a b')].map(b=>b.textContent):[]};
})));
await p.screenshot({path:'/downloads/door-dropdown-1280.png'});
await b.close();
