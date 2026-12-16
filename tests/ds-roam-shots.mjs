import {chromium} from 'playwright';
const ids=['topbar','buttons','sheet','rows','notice','dock'];
const widths=[320,390];
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of widths){
  const pg=await b.newPage();
  await pg.setViewportSize({width:w,height:900});
  await pg.goto('file:///workspace/accadon-dev/docs/design-page.html');
  await pg.waitForTimeout(500);
  const doc=await pg.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}));
  console.log(w,'scrollW',doc.sw,'clientW',doc.cw);
  for(const id of ids){
    const el=await pg.$('#'+id);
    if(!el){console.log('MISSING',id);continue;}
    await el.scrollIntoViewIfNeeded();
    await pg.waitForTimeout(350);
    await el.screenshot({path:`/tmp/roam-${id}-${w}.png`});
  }
  await pg.close();
}
await b.close();
