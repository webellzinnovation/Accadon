import { chromium } from 'playwright';
const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1280,height:900}});
await p.goto('https://accadon.onrender.com/#/app',{waitUntil:'networkidle',timeout:90000});
await p.waitForTimeout(1800);
console.log(JSON.stringify(await p.evaluate(()=>{
  const m=document.querySelector('main.live-login');
  return {children:[...m.children].map(c=>({tag:c.tagName,cls:c.className,bg:getComputedStyle(c).backgroundColor,r:getComputedStyle(c).borderRadius,border:getComputedStyle(c).borderTopWidth}))};
})));
await b.close();
