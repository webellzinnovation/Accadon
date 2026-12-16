import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(400);
  const btn=await p.$('#buttons .ds-row'); await btn.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await btn.screenshot({path:`/tmp/btns-${w}.png`});
  const rows=await p.$('.ds-trows'); await rows.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  await rows.screenshot({path:`/tmp/rows-${w}.png`});
  // with the first disclosure open
  await p.click('label[for="ds-row-open-1"]'); await p.waitForTimeout(400);
  await rows.screenshot({path:`/tmp/rows-open-${w}.png`});
  await p.close();
}
await b.close();
