import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390,768,1280]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
  const el=await p.$('#dock'); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await el.screenshot({path:`/workspace/shots/dock-${w}.png`});
  console.log(w, JSON.stringify(await p.evaluate(()=>{
    const dock=document.querySelector('.ds-dock'), c=dock.querySelector('.ds-dock-plus')||dock.querySelector('.ds-dock-centre');
    const items=[...dock.querySelectorAll('button')];
    const bb=e=>e.getBoundingClientRect();
    let overlaps=0;
    for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){const a=bb(items[i]),d=bb(items[j]);if(a.right>d.left+0.5&&d.right>a.left+0.5)overlaps++;}
    const d=bb(dock), cd=bb(c);
    const outside=[...dock.querySelectorAll('*')].filter(e=>{const r=bb(e);return r.width&&(r.left<d.left-0.5||r.right>d.right+0.5)}).length;
    return {dockW:Math.round(d.width), dockRight:Math.round(d.right), colRight:Math.round(bb(dock.parentElement).right),
      centreW:Math.round(cd.width), raisedBy:Math.round(d.top-cd.top), labels:dock.querySelectorAll('.ds-dock-word').length,
      overlaps, outside, scrollW:document.scrollingElement.scrollWidth, inner:innerWidth,
      haloAnim:getComputedStyle(c).animationName+' '+getComputedStyle(c).animationDuration, haloShadow:getComputedStyle(c).boxShadow.slice(0,60),
      centreBg:getComputedStyle(c).backgroundColor, ring:getComputedStyle(c).borderTopWidth+' '+getComputedStyle(c).borderTopColor};
  })));
  await p.close();
}
await b.close();
