import { chromium } from 'playwright';
const URL='https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005';
const b=await chromium.launch();
// desktop closed + open
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto(URL,{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(1800);
await p.screenshot({path:'/downloads/n1-desktop-closed.png'});
const trig=await p.$('.login-menu-trigger');
if(trig){await trig.click();}
await p.waitForTimeout(600);
const geo=await p.evaluate(()=>{
 const r=n=>{const b=n.getBoundingClientRect();return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),r:Math.round(b.right)}};
 const panel=document.querySelector('.login-menu-panel');const t=document.querySelector('.login-menu-trigger');
 return {panel:panel?{...r(panel),pos:getComputedStyle(panel).position}:null,trigger:t?r(t):null,
  items:panel?[...panel.querySelectorAll('a')].map(a=>(a.textContent||'').trim().slice(0,40)):[]};
});
console.log('DESKTOP',JSON.stringify(geo));
await p.screenshot({path:'/downloads/n1-desktop-open.png'});
await p.close();
// phone with MENU open
const q=await b.newPage({viewport:{width:390,height:900}});
await q.goto(URL,{waitUntil:'networkidle',timeout:90000});
await q.waitForTimeout(1600);
await q.evaluate(()=>{const btn=[...document.querySelectorAll('button')].find(n=>/^(MENU|Menu)$/i.test((n.textContent||'').trim()));if(btn)btn.click()});
await q.waitForTimeout(700);
const phone=await q.evaluate(()=>{
 const r=n=>{const b=n.getBoundingClientRect();return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),r:Math.round(b.right)}};
 const brand=document.querySelector('.wordmark');const nav=document.querySelector('#navigation');
 const panel=document.querySelector('.login-menu-panel');
 return {brand:brand?r(brand):null,nav:nav?{...r(nav),cls:nav.className}:null,panel:panel?{...r(panel),pos:getComputedStyle(panel).position}:null,scrollW:document.documentElement.scrollWidth};
});
console.log('PHONE',JSON.stringify(phone));
await q.screenshot({path:'/downloads/n1-390-menu.png'});
await b.close();
