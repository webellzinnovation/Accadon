import { chromium } from 'playwright';
const url = 'https://accadon.onrender.com/#/t/445bcf59-a896-4ad7-abc1-637c98440665';
const b = await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
for (const w of [1440,390,320]) {
  const p = await (await b.newContext({viewport:{width:w,height:900}})).newPage();
  await p.goto(url, {waitUntil:'networkidle', timeout:60000});
  await p.waitForTimeout(2500);
  await p.screenshot({path:`/tmp/live-fix-${w}.png`, fullPage:true});
  await p.close();
}
await b.close();
console.log('done');
