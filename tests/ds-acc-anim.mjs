import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const out={};
const p=await b.newPage(); await p.setViewportSize({width:390,height:900});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html');
await p.waitForTimeout(400);
const sheet=await p.$('#sheet'); await sheet.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);

const sample=async(ms=560)=>p.evaluate(async(ms)=>{
  const rows=[...document.querySelectorAll('.ds-acc-row')];
  const s=[]; const t0=performance.now();
  await new Promise(res=>{const tick=()=>{const t=performance.now()-t0;
    s.push({t:+t.toFixed(1),h:rows.map(r=>+r.querySelector('.ds-acc-panel').getBoundingClientRect().height.toFixed(2))});
    if(t<ms) requestAnimationFrame(tick); else res();}; requestAnimationFrame(tick);});
  return s;
},ms);

const open=()=>p.evaluate(()=>[...document.querySelectorAll('.ds-acc-in')].map(i=>i.checked));
out.atLoad=await open();
const heights0=await p.evaluate(()=>[...document.querySelectorAll('.ds-acc-panel')].map(x=>+x.getBoundingClientRect().height.toFixed(1)));
out.heightsAtLoad=heights0;

// open row 2 by tapping its header
const p1=sample(); await p.click('.ds-acc-row:nth-of-type(2) .ds-acc-sum'); out.openRow2=await p1;
await p.waitForTimeout(300);
out.afterOpen=await open();
const heights1=await p.evaluate(()=>[...document.querySelectorAll('.ds-acc-panel')].map(x=>+x.getBoundingClientRect().height.toFixed(1)));
out.heightsAfterOpen=heights1;

// close row 2 by tapping its header again (the shut overlay)
const p2=sample(); await p.click('.ds-acc-row:nth-of-type(2) .ds-acc-sum'); out.closeRow2=await p2;
await p.waitForTimeout(300);
out.afterClose=await open();
out.heightsAfterClose=await p.evaluate(()=>[...document.querySelectorAll('.ds-acc-panel')].map(x=>+x.getBoundingClientRect().height.toFixed(1)));

// mid-animation screenshots: open row 3, grab frames
await p.click('.ds-acc-row:nth-of-type(3) .ds-acc-sum');
await p.waitForTimeout(90);
const card=await p.$('.ds-sheet-demo'); await card.screenshot({path:'/tmp/acc-mid-90.png'});
await p.waitForTimeout(80); await card.screenshot({path:'/tmp/acc-mid-170.png'});
await p.waitForTimeout(400); await card.screenshot({path:'/tmp/acc-open-390.png'});
await p.click('.ds-acc-row:nth-of-type(3) .ds-acc-sum');
await p.waitForTimeout(90); await card.screenshot({path:'/tmp/acc-close-mid.png'});
await p.waitForTimeout(400); await card.screenshot({path:'/tmp/acc-closed-390.png'});

const summarise=(s)=>{
  const cols=[0,1,2].map(i=>{const v=s.map(x=>x.h[i]); const distinct=[...new Set(v)];
    const first=v[0],last=v[v.length-1];
    const mid=v.filter(x=>x>0.5&&x<last-0.5).length;
    return {first,last,distinctCount:distinct.length,framesBetween:mid,sample:distinct.slice(0,8)};});
  return {frames:s.length,cols};
};
out.openAnim=summarise(out.openRow2);
out.closeAnim=summarise(out.closeRow2);
delete out.openRow2; delete out.closeRow2;
console.log(JSON.stringify(out,null,1));
await b.close();
