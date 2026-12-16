import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:1250});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(900);
  const el=await p.$('#tdetail .td'); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await el.screenshot({path:`/downloads/td-${w}.png`});
  const m=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,iw:window.innerWidth,paths:document.querySelectorAll('#tdetail .ds-wires path').length}));
  console.log(w,JSON.stringify(m)); await p.close();
}
const p=await b.newPage({deviceScaleFactor:1}); await p.setViewportSize({width:1440,height:1250});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(900);
await p.evaluate(()=>document.querySelector('#tdetail').scrollIntoView()); await p.waitForTimeout(400);
const r=await p.evaluate(()=>{const t=document.querySelector('#tdetail .ds-bracket').getBoundingClientRect();return {x:t.left,y:t.top,w:t.width,h:t.height};});
await p.screenshot({path:'/downloads/td-cols.png',clip:{x:r.x+520,y:r.y-6,width:Math.min(600,1440-r.x-520),height:Math.min(560,r.h+12)}});
await b.close();
