import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [320,390]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(400);
  const s=await p.$('#sheet'); await s.scrollIntoViewIfNeeded(); await p.waitForTimeout(400);
  const card=await p.$('.ds-sheet-demo');
  await card.screenshot({path:`/tmp/sheet-${w}.png`});
  // mid-open frame on row 2
  await p.click('#ds-acc-2 ~ .ds-acc-sum',{force:true});
  await p.waitForTimeout(95);
  await card.screenshot({path:`/tmp/sheet-mid-${w}.png`});
  await p.waitForTimeout(400);
  await card.screenshot({path:`/tmp/sheet-open2-${w}.png`});
  await p.close();
}
await b.close();
