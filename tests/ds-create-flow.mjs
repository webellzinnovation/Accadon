import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:844});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
  const dock=await p.$('#dock'); await dock.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  // open the create sheet
  await p.click('#dock .ds-plus-open'); await p.waitForTimeout(450);
  await p.screenshot({path:`/workspace/shots/create-menu-${w}.png`});
  const menu=await p.evaluate(()=>{
    const sh=document.querySelector('.ds-create-sheet'), st=document.querySelector('.ds-dock-stage'),
          plus=document.querySelector('.ds-dock-plus'), rows=[...document.querySelectorAll('.ds-create-row')];
    const bb=e=>e.getBoundingClientRect(); const cs=e=>getComputedStyle(e);
    return {sheet:{x:Math.round(bb(sh).x),y:Math.round(bb(sh).y),w:Math.round(bb(sh).width),h:Math.round(bb(sh).height),
              op:cs(sh).opacity,vis:cs(sh).visibility, inViewport:bb(sh).top>=0&&bb(sh).right<=innerWidth+0.5},
      stageW:Math.round(bb(st).width), rows:rows.length, rowH:rows.map(r=>Math.round(bb(r).height)),
      rowW:rows.map(r=>Math.round(bb(r).width)),
      plusSize:Math.round(bb(plus).width)+'x'+Math.round(bb(plus).height),
      openLabelOp:cs(document.querySelector('.ds-plus-open')).opacity,
      closeLabelOp:cs(document.querySelector('.ds-plus-close')).opacity,
      scrollW:document.scrollingElement.scrollWidth, inner:innerWidth};
  });
  // choose an option -> dialog with that title
  await p.click('#dock .ds-create-row:nth-child(2)'); await p.waitForTimeout(450);
  const after=await p.evaluate(()=>{
    const layer=document.querySelector('.ds-pop-layer');
    const vis=[...document.querySelectorAll('.ds-pop-copy')].filter(e=>getComputedStyle(e).display!=='none').map(e=>e.id);
    const menuVis=getComputedStyle(document.querySelector('.ds-create-sheet')).visibility;
    return {dialog:getComputedStyle(layer).visibility, showing:vis, menu:menuVis};
  });
  await p.screenshot({path:`/workspace/shots/create-chosen-${w}.png`});
  // close by scrim
  await p.mouse.click(8,40); await p.waitForTimeout(450);
  const closed=await p.evaluate(()=>({dialog:getComputedStyle(document.querySelector('.ds-pop-layer')).visibility,
    menu:getComputedStyle(document.querySelector('.ds-create-sheet')).visibility,
    plusOpenOp:getComputedStyle(document.querySelector('.ds-plus-open')).opacity}));
  console.log(w, JSON.stringify({menu, after, closed}));
  await p.close();
}
await b.close();
