import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const widths=(process.env.WIDTHS||'1440,390').split(',').map(Number);
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:'ignore',env:{...process.env,FIXTURE_PAYMENTS:'1',FIXTURE_DRAWS:'1'}});
await new Promise(r=>setTimeout(r,7000));
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
for(const w of widths){
 const page=await browser.newPage({viewport:{width:w,height:900}});
 await page.goto('http://127.0.0.1:5173/app');await page.waitForTimeout(800);
 await page.getByLabel('Email',{exact:true}).fill('pay-player@example.test');await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();
 await page.getByRole('button',{name:'Sign out'}).waitFor({timeout:15000});await page.waitForTimeout(800);
 await page.screenshot({path:`artifacts/glass/dark-${w}.png`});
 await page.waitForTimeout(1200);
 await page.screenshot({path:`artifacts/glass/on-${w}.png`});
 await page.close();
}
await browser.close();vite.kill();server.kill();
