import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({deviceScaleFactor:1}); await p.setViewportSize({width:1440,height:1250});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(700);
await p.evaluate(()=>document.querySelector('#tdetail').scrollIntoView());
await p.waitForTimeout(400);
const t=await p.evaluate(()=>{const r=document.querySelector('#tdetail .td-panel').getBoundingClientRect();return {x:r.left,y:r.top};});
await p.screenshot({path:'/downloads/rules-1440.png',clip:{x:t.x-6,y:t.y+40,width:1120,height:110}});
// pixel probe: along the rule line, count ink pixels per column
const probe=await p.evaluate(async()=>{
  const c=document.querySelector('#tdetail .td-panel'); const r=c.getBoundingClientRect();
  return {panelTop:Math.round(r.top),panelLeft:Math.round(r.left)};
});
console.log(JSON.stringify(probe));
await b.close();
