import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const ctx=await b.newContext({viewport:{width:390,height:900},deviceScaleFactor:3});
const p=await ctx.newPage();
await p.goto('file:///workspace/accadon-dev/docs/design-page.html');
await p.waitForTimeout(400);
const nav=await p.$('.ds-dock');
await nav.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
await nav.screenshot({path:'/tmp/dockbar-3x.png'});
const px=await p.evaluate(()=>{
  const cs=document.querySelector('.ds-dock button.is-active');
  return {color:getComputedStyle(cs).color, w:Math.round(cs.getBoundingClientRect().width)};
});
console.log(JSON.stringify(px));
await b.close();
