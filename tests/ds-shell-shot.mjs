import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [390,1440]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:900});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(500);
  await p.screenshot({path:`/tmp/shell-${w}-top.png`});
  const sec=await p.$('#shell'); await sec.scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
  await p.screenshot({path:`/tmp/shell-${w}-section.png`});
  await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await p.waitForTimeout(600);
  await p.screenshot({path:`/tmp/shell-${w}-foot.png`});
  await p.close();
}
await b.close();
