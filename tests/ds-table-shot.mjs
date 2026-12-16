import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html');
  await p.waitForTimeout(400);
  const el=await p.$('#table'); await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await el.screenshot({path:`/tmp/table-${w}.png`});
  const card=await p.$('.ds-table-card'); await card.screenshot({path:`/tmp/tablecard-${w}.png`});
  await p.close();
}
await b.close();
