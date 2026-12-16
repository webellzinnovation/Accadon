import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [1024,1440]){
 const p=await b.newPage(); await p.setViewportSize({width:w,height:1000});
 await p.goto('file:///workspace/accadon-dev/docs/design-page.html#tdetail'); await p.waitForTimeout(700);
 const card=await p.$('#tdetail .ds-match.is-live');
 await card.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
 await card.screenshot({path:`/downloads/td-live-${w}.png`});
 const m=await p.evaluate(()=>{const c=document.querySelector('#tdetail .ds-match.is-live');const chip=c.querySelector('.td-live');const r=c.getBoundingClientRect(),q=chip.getBoundingClientRect();
   return {cardW:Math.round(r.width),chipRight:Math.round(q.right-r.right),chipBottom:Math.round(r.bottom-q.bottom)};});
 console.log(w,JSON.stringify(m));
 await p.close();
}
await b.close();
