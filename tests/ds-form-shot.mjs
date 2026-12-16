import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [390,1440]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:1200});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(500);
  const el=await p.$('#tournaments .ds-form');
  await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  const m=await p.evaluate(()=>{
    const f=document.querySelector('#tournaments .ds-form');
    const fr=f.getBoundingClientRect(); const cs=getComputedStyle(f);
    const kids=[...f.querySelectorAll('input,button,.ds-trigger,.ds-chip')].map(k=>{const r=k.getBoundingClientRect();
      return {t:k.tagName.toLowerCase(),r:+r.right.toFixed(1),over:+(r.right-(fr.right-parseFloat(cs.paddingRight))).toFixed(1)};});
    return {formW:+fr.width.toFixed(1), padR:cs.paddingRight, box:cs.boxSizing, worst:Math.max(...kids.map(k=>k.over))};
  });
  console.log(w, JSON.stringify(m));
  await el.screenshot({path:`/downloads/form-${w}.png`});
  await p.screenshot({path:`/downloads/tourn-${w}.png`, fullPage:false});
  await p.close();
}
await b.close();
