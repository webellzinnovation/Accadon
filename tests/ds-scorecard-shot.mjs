import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [390,1440]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(500);
  // entry point: the bracket card itself is the link
  const card=await p.$('a.ds-match--link[href="#sc-qf1"]');
  await card.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await card.focus(); await p.waitForTimeout(200);
  const box=await card.boundingBox();
  const links=await p.evaluate(()=>document.querySelectorAll('a.ds-match--link, a.ds-fixture--link').length);
  console.log(w,'entry links',links,'card',JSON.stringify({w:+box.width.toFixed(1),h:+box.height.toFixed(1)}));
  await p.screenshot({path:`/downloads/score-entry-${w}.png`});
  // open it
  await card.click(); await p.waitForTimeout(500);
  const st=await p.evaluate(()=>{const l=document.querySelector('#sc-qf1');const cs=getComputedStyle(l);
    const sh=l.querySelector('.ds-sc-sheet');
    return {opacity:cs.opacity,vis:cs.visibility,sheetOpacity:getComputedStyle(sh).opacity,hash:location.hash};});
  console.log(w,'open',JSON.stringify(st));
  await p.screenshot({path:`/downloads/scorecard-${w}.png`});
  // close by the scrim
  await p.click('#sc-qf1 .ds-sc-scrim',{position:{x:5,y:5}}); await p.waitForTimeout(450);
  console.log(w,'after close',await p.evaluate(()=>({hash:location.hash,vis:getComputedStyle(document.querySelector('#sc-qf1')).visibility})));
  await p.close();
}
await b.close();
