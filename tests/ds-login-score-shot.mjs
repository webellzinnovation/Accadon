import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [390,1440]){
  const p=await b.newPage(); await p.setViewportSize({width:w,height:1000});
  await p.goto('file:///workspace/accadon-dev/docs/design-page.html'); await p.waitForTimeout(500);
  for(const [name,sel] of [['login','#login .ds-demo-grid'],['board','#scores .ds-board'],['umpire','.ds-umpire'],['cards','#scores .ds-demo-grid'],['gtable','.ds-gtable']]){
    const el=await p.$(sel); if(!el){console.log('miss',sel);continue;}
    await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(250);
    await el.screenshot({path:`/tmp/s-${name}-${w}.png`});
  }
  await p.close();
}
await b.close();
