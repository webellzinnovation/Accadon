import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const ctx=await b.newContext({reducedMotion:'reduce', viewport:{width:390,height:900}});
const p=await ctx.newPage();
await p.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
const el=await p.$('#dock'); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
await el.screenshot({path:'/workspace/shots/dock-390-reduced.png'});
console.log(await p.evaluate(()=>{
  const c=document.querySelector('.ds-dock-plus')||document.querySelector('.ds-dock-centre');
  const cs=getComputedStyle(c);
  return {animName:cs.animationName, animDur:cs.animationDuration, shadow:cs.boxShadow.slice(0,70),
    ball:getComputedStyle(document.querySelector('.ds-ball')).animationDuration,
    reveal:getComputedStyle(document.querySelector('.ds-reveal')).transitionDuration};
}));
await b.close();
