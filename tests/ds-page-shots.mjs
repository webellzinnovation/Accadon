import {chromium} from 'playwright';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewportSize({width:390,height:844});
await p.goto('file:///downloads/accadon-design-page.html',{waitUntil:'load'});
for(const [sel,name] of [['#fields','fields'],['#buttons','buttons'],['#dock','dock'],['#colour','colour']]){
  const el=await p.$(sel); if(!el){console.log('missing',sel);continue;}
  await el.scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
  await el.screenshot({path:`/downloads/ds-${name}-390.png`});
  console.log(name, (await el.boundingBox()));
}
await b.close();
