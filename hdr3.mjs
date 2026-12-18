import { chromium } from 'playwright';
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:390,height:900}});
await p.goto('https://accadon.onrender.com/t/37733773-963d-4f52-99dc-29bcb0cea005',{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(1600);
await p.evaluate(()=>{const btn=[...document.querySelectorAll('button')].find(n=>/^(MENU|Menu)$/i.test((n.textContent||'').trim()));if(btn)btn.click()});
await p.waitForTimeout(600);
await p.evaluate(()=>{const btn=[...document.querySelectorAll('button,a')].find(n=>/^Login$/i.test((n.textContent||'').trim()));if(btn)btn.click()});
await p.waitForTimeout(700);
const info=await p.evaluate(()=>{
  const rect=n=>{const b=n.getBoundingClientRect();return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),r:Math.round(b.right),w:Math.round(b.width),h:Math.round(b.height)}};
  const cand=[...document.querySelectorAll('div,ul,section,nav')].filter(n=>/Tournament organizer/i.test(n.textContent||'')&&(n.textContent||'').length<300);
  const best=cand.sort((a,b)=>(a.textContent||'').length-(b.textContent||'').length)[0];
  const brand=document.querySelector('header a,header img')?.closest('a');
  const loginBtn=[...document.querySelectorAll('button')].find(n=>/^(MENU|Menu|LOGIN|Login)$/i.test((n.textContent||'').trim()));
  return {strip:best?{...rect(best),cls:(best.className||'').toString().slice(0,60),text:(best.textContent||'').trim().slice(0,100),pos:getComputedStyle(best).position}:null,
    brand:brand?rect(brand):null,login:loginBtn?{txt:(loginBtn.textContent||'').trim(),...rect(loginBtn)}:null};
});
console.log(JSON.stringify(info));
await p.screenshot({path:'/downloads/hdr390.png'});
await b.close();
