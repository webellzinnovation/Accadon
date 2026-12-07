import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:'ignore',env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1'}});
await new Promise(r=>setTimeout(r,7000));
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
for(const th of ['dark','light'])for(const w of (process.env.WIDTHS||'1440,390').split(',').map(Number)){
 const page=await browser.newPage({viewport:{width:w,height:900}});await page.addInitScript(t=>localStorage.setItem('accadon:theme',t),th);
 await page.goto('http://127.0.0.1:5173/app');await page.getByLabel('Email',{exact:true}).fill('pay-player@example.test');await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();await page.getByRole('button',{name:'Sign out'}).waitFor({timeout:15000});
 const list=await (await page.context().request.get('http://127.0.0.1:5173/api/live/tournaments')).json().catch(()=>null);
 const t=list?.tournaments?.find(x=>x.name==='Form Demo Open');console.log(w,t?.name);
 if(t){await page.screenshot({path:`artifacts/glass/ws-${th}-${w}.png`});await page.goto(`http://127.0.0.1:5173/#/t/${t.id}`);await page.waitForTimeout(2000);await page.screenshot({path:`artifacts/glass/pub-${th}-${w}.png`,fullPage:true})}
 await page.close();
}
await browser.close();vite.kill();server.kill();
