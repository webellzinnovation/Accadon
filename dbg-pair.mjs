import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({deviceScaleFactor:1}); await p.setViewportSize({width:1440,height:1250});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(800);
const el=await p.$('#tdetail .td'); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
const r=await p.evaluate(()=>{
  const R=e=>{const b=e.getBoundingClientRect();return {l:Math.round(b.left),r:Math.round(b.right),t:Math.round(b.top),b:Math.round(b.bottom)}};
  const panel=R(document.querySelector('#tdetail .td-panel'));
  const pair=R(document.querySelector('#tdetail .td-pair'));
  const heads=[...document.querySelectorAll('#tdetail .td-colhead')].map(h=>R(h));
  return {panel,pair,heads,overlap: !(pair.t>=panel.b||pair.b<=panel.t||pair.r<=panel.l||pair.l>=panel.r)};
});
console.log(JSON.stringify(r));
// 1:1 crops
const pairEl=await p.$('#tdetail .td-pair'); await pairEl.screenshot({path:'/downloads/pair-100.png'});
const box=await p.evaluate(()=>{const t=document.querySelector('#tdetail .td-panel').getBoundingClientRect();return {x:t.left,y:t.top}});
await p.screenshot({path:'/downloads/rules-1440.png',clip:{x:1010,y:box.y-10,width:390,height:130}});
await b.close();
