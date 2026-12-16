const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [412,430]){
  const p=await b.newPage();
  await p.setViewportSize({width:w,height:1800});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html');
  await p.waitForTimeout(1000);
  const r=await p.evaluate(()=>{
    const sc=document.querySelector('.ds-draw-scroll'); const scR=sc.getBoundingClientRect();
    const c0=sc.querySelectorAll('.ds-bracket-col')[0].querySelector('.ds-match');
    const rect=c0.getBoundingClientRect();
    const score=c0.querySelector('.ds-match-score').getBoundingClientRect();
    const next=sc.querySelectorAll('.ds-bracket-col')[1].querySelector('.ds-match').getBoundingClientRect();
    return {container:Math.round(scR.width), card:Math.round(rect.width),
      scoreInside:score.right<=scR.right+0.5, scoreGap:Math.round(scR.right-score.right),
      peek:Math.round(scR.right-next.left),
      hint:getComputedStyle(document.querySelector('.ds-draw-hint')).display,
      locWrap:[...sc.querySelectorAll('.ds-loc')].filter(e=>e.getBoundingClientRect().height>24).length,
      nameWrap:[...sc.querySelectorAll('b')].filter(e=>e.scrollWidth>e.clientWidth+1).length};
  });
  console.log('WIDTH',w,JSON.stringify(r));
  const t=await p.$('div.ds-tcard:has(.ds-bracket)');
  await t.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await t.screenshot({path:'/downloads/draw-'+w+'.png'});
  await p.close();
}
await b.close();
})();
