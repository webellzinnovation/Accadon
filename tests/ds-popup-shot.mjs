import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:844});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
  const trig=await p.$('#popup .ds-pop-open'); await trig.scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
  await p.screenshot({path:`/workspace/shots/popup-closed-${w}.png`});
  await trig.click(); await p.waitForTimeout(450);
  await p.screenshot({path:`/workspace/shots/popup-open-${w}.png`});
  const m=await p.evaluate(()=>{
    const layer=document.querySelector('.ds-pop-layer'), scrim=document.querySelector('.ds-scrim'),
          panel=document.querySelector('.ds-pop-panel'), close=document.querySelector('.ds-pop-close');
    const cs=e=>getComputedStyle(e);
    const bb=e=>e.getBoundingClientRect();
    return {open:cs(layer).visibility, layerOpacity:cs(layer).opacity,
      scrimBlur:cs(scrim).backdropFilter||cs(scrim).webkitBackdropFilter, scrimBg:cs(scrim).backgroundColor,
      panel: {w:Math.round(bb(panel).width), h:Math.round(bb(panel).height), transform:cs(panel).transform, opacity:cs(panel).opacity, inViewport: bb(panel).top>=0&&bb(panel).bottom<=innerHeight+0.5},
      closeSize:Math.round(bb(close).width)+'x'+Math.round(bb(close).height),
      bodyOverflow:cs(document.body).overflow};
  });
  // close by scrim
  await p.mouse.click(8, 40); await p.waitForTimeout(450);
  const afterScrim=await p.evaluate(()=>getComputedStyle(document.querySelector('.ds-pop-layer')).visibility);
  // reopen and close with the X
  await trig.click(); await p.waitForTimeout(400);
  await p.click('.ds-pop-close'); await p.waitForTimeout(450);
  const afterX=await p.evaluate(()=>getComputedStyle(document.querySelector('.ds-pop-layer')).visibility);
  console.log(w, JSON.stringify({...m, afterScrim, afterX}));
  await p.close();
}
await b.close();
