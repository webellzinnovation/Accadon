import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [1440,1024,768,412]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:1250});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(900);
  const el=await p.$('#tdetail .td');
  await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await el.screenshot({path:`/downloads/td-${w}.png`});
  await p.screenshot({path:`/downloads/td-view-${w}.png`});
  const m=await p.evaluate(()=>({scrollW:document.documentElement.scrollWidth,inner:window.innerWidth,
    rail:getComputedStyle(document.querySelector('.ds-rail')).width,
    paths:document.querySelectorAll('#tdetail .ds-wires path').length}));
  console.log(w,JSON.stringify(m));
  await p.close();
}
await b.close();
