import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:844});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
  await p.waitForTimeout(300);
  await p.screenshot({path:`/workspace/shots/scroll-rest-${w}.png`});
  // jump via the contents strip, capture mid-flight and settled
  const target=await p.$('.ds-toc a[href="#cards"]');
  await target.click();
  await p.waitForTimeout(120);
  const mid=await p.evaluate(()=>Math.round(window.scrollY));
  await p.screenshot({path:`/workspace/shots/scroll-mid-${w}.png`});
  await p.waitForTimeout(1200);
  const settled=await p.evaluate(()=>Math.round(window.scrollY));
  // measure entry state of a block that has just entered
  const states=await p.evaluate(()=>{
    const out=[];
    document.querySelectorAll('.ds-block-head').forEach(h=>{
      const r=h.getBoundingClientRect(); const cs=getComputedStyle(h);
      if(r.top<innerHeight&&r.bottom>0) out.push({t:Math.round(r.top),o:Number(cs.opacity).toFixed(2),tr:cs.transform});
    });
    return out.slice(0,6);
  });
  const info=await p.evaluate(()=>({
    scrollW:document.scrollingElement.scrollWidth, inner:innerWidth,
    smooth:getComputedStyle(document.documentElement).scrollBehavior,
    supportsView:CSS.supports('animation-timeline','view()'),
    blocks:document.querySelectorAll('.ds-block').length,
    tocLinks:document.querySelectorAll('.ds-toc a').length,
    scripts:document.querySelectorAll('script').length}));
  console.log(w, JSON.stringify({mid,settled,states,info}));
  await p.close();
}
// reduced motion
const ctx=await b.newContext({reducedMotion:'reduce',viewport:{width:390,height:844}});
const p2=await ctx.newPage(); await p2.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
console.log('reduced', JSON.stringify(await p2.evaluate(()=>({
  smooth:getComputedStyle(document.documentElement).scrollBehavior,
  headAnim:getComputedStyle(document.querySelector('.ds-block-head')).animationName,
  headOpacity:getComputedStyle(document.querySelector('.ds-block-head')).opacity}))));
await b.close();
