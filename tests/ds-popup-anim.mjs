import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewportSize({width:390,height:844});
await p.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
const panel=()=>p.evaluate(()=>{const e=document.querySelector('.ds-pop-panel');const cs=getComputedStyle(e);return {t:cs.transform,o:cs.opacity};});
const layer=()=>p.evaluate(()=>{const cs=getComputedStyle(document.querySelector('.ds-pop-layer'));return {o:cs.opacity,v:cs.visibility};});
const trig=await p.$('#popup .ds-pop-open'); await trig.scrollIntoViewIfNeeded();
const closed=await panel();
await trig.click();
await p.waitForTimeout(80); const mid=await panel(); const midLayer=await layer();
await p.waitForTimeout(400); const open=await panel();
console.log(JSON.stringify({closed, mid, midLayer, open, animating: mid.t!==closed.t && mid.t!==open.t}));
// reduced motion
const ctx=await b.newContext({reducedMotion:'reduce', viewport:{width:390,height:844}});
const p2=await ctx.newPage(); await p2.goto('file:///workspace/accadon-dev/docs/design-page.html',{waitUntil:'load'});
console.log('reduced:', JSON.stringify(await p2.evaluate(()=>{const cs=getComputedStyle(document.querySelector('.ds-pop-panel'));return {transition:cs.transitionDuration, scrimBlur:getComputedStyle(document.querySelector('.ds-scrim')).backdropFilter};})));
await b.close();
