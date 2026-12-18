import { chromium } from 'playwright';
const b=await chromium.launch();
for (const w of [360,390,414]){
  const p=await b.newPage({viewport:{width:w,height:900}});
  await p.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005',{waitUntil:'networkidle',timeout:90000});
  await p.waitForTimeout(1600);
  const opened=await p.evaluate(()=>{const btn=[...document.querySelectorAll('button')].find(n=>/^(MENU|Menu)$/i.test((n.textContent||'').trim()));if(!btn)return 'no menu';btn.click();return 'clicked'});
  await p.waitForTimeout(700);
  const info=await p.evaluate(()=>{
    const rect=n=>{const b=n.getBoundingClientRect();return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),r:Math.round(b.right),w:Math.round(b.width)}};
    const strip=[...document.querySelectorAll('div,ul,nav,section')].filter(n=>/Tournament organizer/i.test(n.textContent||'')&&(n.textContent||'').length<260);
    const best=strip.sort((a,b)=>a.textContent.length-b.textContent.length)[0];
    const brand=document.querySelector('header a,header [class*=brand],header img')?.closest('a,div');
    const menuBtn=[...document.querySelectorAll('button')].find(n=>/^(MENU|Menu|LOGIN|Login)$/i.test((n.textContent||'').trim()));
    return {opened:true,strip:best?{...rect(best),cls:(best.className||'').toString().slice(0,50),text:(best.textContent||'').trim().slice(0,90)}:null,
      brand:brand?rect(brand):null, menu:menuBtn?{txt:(menuBtn.textContent||'').trim(),...rect(menuBtn)}:null,
      pageScrollW:document.documentElement.scrollWidth,innerW:innerWidth};
  });
  console.log(w,opened,JSON.stringify(info));
  if(w===390) await p.screenshot({path:'/downloads/hdr390.png'});
  await p.close();
}
await b.close();
