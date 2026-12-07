import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const SHOT=process.env.SHOT||'after';let fails=0;const bad=m=>{fails++;console.log('FAIL',m)};
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
try{const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
for(const width of (process.env.WIDTHS||"1440,390,320").split(",").map(Number)){
 const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_PAYMENTS:'1'}});
 await new Promise(r=>{server.stdout.on('data',d=>{if(/listen|ready|http/i.test(String(d)))r()});setTimeout(r,6000)});
 const page=await browser.newPage({viewport:{width,height:1000}});
 await page.goto('http://127.0.0.1:5173/app');
 await page.getByLabel('Email',{exact:true}).fill('pay-player@example.test');await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();
 await page.getByRole('button',{name:'Sign out'}).waitFor({timeout:15000}).catch(async e=>{await page.screenshot({path:'/tmp/regdbg.png'});throw e});await page.getByRole('button',{name:/tournaments/i}).first().click({timeout:8000}).catch(async e=>{await page.screenshot({path:'/tmp/regdbg.png'});throw e});await page.waitForTimeout(1200);
 const rec=page.locator('.live-record').filter({hasText:'Form Demo Open'});
 await rec.getByRole('button',{name:/Register/}).first().click({timeout:5000}).catch(async e=>{await page.screenshot({path:'/tmp/regdbg.png',fullPage:true});throw e});
 const dlg=page.locator('form.tf');await dlg.waitFor({timeout:8000}).catch(async e=>{await page.screenshot({path:'/tmp/regdbg.png'});throw e});
 for(const l of ['Date of birth','Phone','Club or academy'])if(!await dlg.getByLabel(l).count())bad(`${width} missing field ${l}`);
 if(await dlg.getByLabel('Guardian name').count())bad(`${width} guardian shown for adult`);
 await dlg.getByLabel('Date of birth').fill('2014-05-10');
 if(!await dlg.getByLabel('Guardian name').count())bad(`${width} guardian must show for minor`);
 await page.screenshot({path:`artifacts/wizard/reg-${SHOT}-minor-${width}.png`});
 await dlg.getByLabel('Date of birth').fill('1995-05-10');
 if(await dlg.getByLabel('Guardian name').count())bad(`${width} guardian should hide for adult`);
 await page.screenshot({path:`artifacts/wizard/reg-${SHOT}-adult-${width}.png`});
 const ov=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);if(ov>0)bad(`${width} overflow ${ov}`);
 await page.close();server.kill();await new Promise(r=>setTimeout(r,500));}
await browser.close()}finally{vite.kill()}
console.log(fails?'FAILED':'ALL PASS');process.exit(fails?1:0)
