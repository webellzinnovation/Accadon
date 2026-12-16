import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [1440,412]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:1100});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(900);
  const el=await p.$('#tdetail .td');
  await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
  const box=await el.boundingBox(); console.log(w,'td',Math.round(box.width),'x',Math.round(box.height));
  await el.screenshot({path:`/downloads/td-${w}.png`});
  await p.screenshot({path:`/downloads/td-view-${w}.png`});
  const info=await p.evaluate(()=>{
    const br=document.querySelector('#tdetail .ds-bracket');
    const svg=br.querySelector('.ds-wires');
    const cols=[...br.querySelectorAll('.ds-bracket-col')].map(c=>{const r=c.getBoundingClientRect();return {l:Math.round(r.left),w:Math.round(r.width),cards:c.querySelectorAll('.ds-match').length};});
    const heads=[...document.querySelectorAll('#tdetail .td-colhead')].map(h=>{const r=h.getBoundingClientRect();return {l:Math.round(r.left),w:Math.round(r.width)};});
    const dd=document.querySelector('#tdetail .td-dd').getBoundingClientRect();
    const doc=document.documentElement;
    return {paths:svg.querySelectorAll('path').length,cols,heads,dd:{t:Math.round(dd.top),r:Math.round(dd.right)},
      scrollW:doc.scrollWidth,inner:window.innerWidth,
      panelW:Math.round(document.querySelector('#tdetail .td-panel').getBoundingClientRect().width)};
  });
  console.log(w,JSON.stringify(info));
  await p.close();
}
await b.close();
