import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [1440,412]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:1200});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(900);
  const el=await p.$('#tdetail .td');
  await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await el.screenshot({path:`/downloads/td-${w}.png`});
  await p.screenshot({path:`/downloads/td-view-${w}.png`});
  if(w===412){
    const sc=await p.$('#tdetail .ds-draw-scroll');
    await sc.evaluate(e=>e.scrollLeft=e.scrollWidth);
    await p.waitForTimeout(500);
    await (await p.$('#tdetail .td-panel')).screenshot({path:'/downloads/td-412-end.png'});
    const hint=await p.evaluate(()=>{const h=document.querySelector('#tdetail .ds-draw-hint');return {d:getComputedStyle(h).display,t:h.textContent.trim()};});
    console.log('hint',JSON.stringify(hint));
  }
  await p.close();
}
await b.close();
