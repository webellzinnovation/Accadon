import { chromium } from 'playwright';
const b=await chromium.launch();
for (const w of [768,900,1000,1280]){
  const p=await b.newPage({viewport:{width:w,height:900}});
  await p.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005',{waitUntil:'networkidle',timeout:90000});
  await p.waitForTimeout(1500);
  const r=await p.evaluate(()=>{
    const rect=n=>{const b=n.getBoundingClientRect();return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),r:Math.round(b.right)}};
    const trig=document.querySelector('.login-menu-trigger');
    const brand=document.querySelector('.wordmark');
    if(!trig)return {err:'no trigger',brand:brand?rect(brand):null};
    trig.click();
    return {brand:brand?rect(brand):null,trig:rect(trig),opened:true};
  });
  await p.waitForTimeout(500);
  const after=await p.evaluate(()=>{
    const rect=n=>{const b=n.getBoundingClientRect();return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),r:Math.round(b.right)}};
    const panel=document.querySelector('.login-menu-panel');
    const nav=document.querySelector('#navigation');
    const brand=document.querySelector('.wordmark');
    return {panel:panel?{...rect(panel),pos:getComputedStyle(panel).position}:null,brand:brand?rect(brand):null,nav:nav?{...rect(nav),cls:nav.className}:null,scrollW:document.documentElement.scrollWidth,innerW:innerWidth};
  });
  console.log(w,JSON.stringify(after));
  await p.close();
}
await b.close();
