import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:844});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
  await p.waitForTimeout(900);
  await p.screenshot({path:`/workspace/shots/scroll-rest-${w}.png`});
  // mid-entry: put the cards head near the bottom of the viewport
  await p.evaluate(()=>{const h=document.querySelector('#cards .ds-block-head');const abs=h.getBoundingClientRect().top+scrollY;window.scrollTo({top:abs-800,behavior:'instant'});});
  await p.waitForTimeout(250);
  await p.screenshot({path:`/workspace/shots/scroll-mid-${w}.png`});
  const midState=await p.evaluate(()=>{const h=document.querySelector('#cards .ds-block-head');const cs=getComputedStyle(h);
    return {op:Number(cs.opacity).toFixed(2), ty:cs.transform, top:Math.round(h.getBoundingClientRect().top)};});
  // jump by toc and confirm it glides then settles
  await p.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await p.waitForTimeout(200);
  await p.click('.ds-toc a[href="#table"]');
  await p.waitForTimeout(100); const flight=await p.evaluate(()=>Math.round(scrollY));
  await p.waitForTimeout(1200); const landed=await p.evaluate(()=>Math.round(scrollY));
  await p.screenshot({path:`/workspace/shots/scroll-landed-${w}.png`});
  const info=await p.evaluate(()=>({scrollW:document.scrollingElement.scrollWidth, inner:innerWidth,
    smooth:getComputedStyle(document.documentElement).scrollBehavior, scripts:document.querySelectorAll('script').length}));
  console.log(w, JSON.stringify({midState, flight, landed, info}));
  await p.close();
}
await b.close();
