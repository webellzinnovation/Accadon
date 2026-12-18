import { chromium } from 'playwright';
const b=await chromium.launch();
for (const [route,name] of [['/#/app','app'],['/#/partner','partner']]){
  for (const w of [1280,390]){
    const p=await b.newPage({viewport:{width:w,height:900}});
    await p.goto('https://accadon.onrender.com'+route,{waitUntil:'networkidle',timeout:90000});
    await p.waitForTimeout(1800);
    const info=await p.evaluate(()=>({
      header:!!document.querySelector('.header'),
      headerText:(document.querySelector('.header')?.innerText||'').replace(/\n+/g,' | ').slice(0,120),
      main:(document.querySelector('main')?.className||''),
      eyebrow:document.querySelector('.eyebrow')?.textContent||null,
      panelBg:(()=>{const s=document.querySelector('.live-login section, .live-login form, .live-login > section');return s?getComputedStyle(s).backgroundColor+' r'+getComputedStyle(s).borderRadius:null})()
    }));
    console.log(route,w,JSON.stringify(info));
    await p.screenshot({path:`/downloads/door-${name}-${w}.png`});
    await p.close();
  }
}
await b.close();
