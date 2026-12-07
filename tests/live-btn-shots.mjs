import { chromium } from 'playwright';
const B='https://accadon.onrender.com/';
const pages=[['home',B],['login',B+'#/app'],['partner',B+'#/partner'],['pubt',B+'#/t/445bcf59-a896-4ad7-abc1-637c98440665']];
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
for(const w of [1440,390,320]){const p=await (await b.newContext({viewport:{width:w,height:900}})).newPage();
 for(const [n,u] of pages){await p.goto(u,{waitUntil:'networkidle',timeout:60000});await p.waitForTimeout(1800);
  const bad=await p.evaluate(()=>[...document.querySelectorAll('.button,.live-secondary,.login-link')].filter(e=>e.offsetParent!==null).map(e=>{const c=getComputedStyle(e),h=Math.round(e.getBoundingClientRect().height);return (e.textContent||'').trim().slice(0,20)+' '+h+'/'+c.fontSize+'/'+c.borderRadius}));
  console.log(w,n,bad.join(' ; '));
  await p.screenshot({path:`/tmp/livebtn-${n}-${w}.png`});}
 await p.close();}
await b.close();
