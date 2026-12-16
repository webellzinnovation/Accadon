import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
  const el=await p.$('#scroll'); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
  await el.screenshot({path:`/workspace/shots/motion-${w}.png`});
  console.log(w, JSON.stringify(await p.evaluate(()=>{
    const pit=document.querySelector('.ds-pitch'), ball=document.querySelector('.ds-ball'), sc=document.querySelector('.ds-scroll');
    const rows=[...sc.querySelectorAll('p')];
    const r=sc.getBoundingClientRect(), last=r.bottom;
    const cut=rows.filter(el=>{const a=el.getBoundingClientRect();return a.top<r.bottom-0.5&&a.bottom>r.bottom+0.5;}).length;
    return {pitchW:Math.round(pit.getBoundingClientRect().width), pitchH:Math.round(pit.getBoundingClientRect().height),
      ballW:Math.round(ball.getBoundingClientRect().width), scrollH:Math.round(r.height), rowsCutByBottomEdge:cut,
      scrollW:document.scrollingElement.scrollWidth, inner:innerWidth};
  })));
  await p.close();
}
await b.close();
