import { chromium } from 'playwright';
const b=await chromium.launch();
for (const w of [360,390,414]){
  const p=await b.newPage({viewport:{width:w,height:900}});
  await p.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005',{waitUntil:'networkidle',timeout:90000});
  await p.waitForTimeout(1800);
  const info=await p.evaluate(()=>{
    const r=(sel)=>{const n=document.querySelector(sel);if(!n)return null;const b=n.getBoundingClientRect();return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),r:Math.round(b.right),h:Math.round(b.height)}};
    const brand=r('header a, .brand, [class*=brand]');
    const login=[...document.querySelectorAll('button,a')].map(n=>({n,txt:(n.textContent||'').trim(),b:n.getBoundingClientRect()})).filter(x=>/^(LOGIN|MENU)$/i.test(x.txt)).map(x=>({txt:x.txt,t:Math.round(x.b.top),b:Math.round(x.b.bottom),l:Math.round(x.b.left),r:Math.round(x.b.right)}));
    const strip=[...document.querySelectorAll('nav,ul,div')].filter(n=>/Tournament organizer/i.test(n.textContent||'')&&(n.textContent||'').length<200).map(n=>{const b=n.getBoundingClientRect();return {cls:(n.className||'').toString().slice(0,40),t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),r:Math.round(b.right),scrollW:n.scrollWidth,clientW:n.clientWidth}}).slice(0,3);
    return {brand,login,strip,pageScrollW:document.documentElement.scrollWidth,innerW:innerWidth};
  });
  console.log(w,JSON.stringify(info));
  if(w===390) await p.screenshot({path:'/downloads/hdr390.png'});
  await p.close();
}
await b.close();
