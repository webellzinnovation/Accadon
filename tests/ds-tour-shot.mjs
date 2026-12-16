import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [390,1440]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:1000});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(500);
  const sec=await p.$('#tournaments'); await sec.scrollIntoViewIfNeeded(); await p.waitForTimeout(600);
  const parts=[['list','.ds-tcards'],['bracket','.ds-bracket'],['standings','#tournaments .ds-table-card'],['fixtures','#tournaments .ds-demo-grid'],['form','#tournaments .ds-form'],['entries','.ds-entries']];
  for(const [name,sel] of parts){
    const el=await p.$(sel);
    if(!el) { console.log('missing',sel); continue; }
    await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(250);
    await el.screenshot({path:`/tmp/t-${name}-${w}.png`});
  }
  await p.close();
}
await b.close();
