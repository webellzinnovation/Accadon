import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const s=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:'ignore',env:{...process.env,FIXTURE_PAYMENTS:'1',FIXTURE_DRAWS:'1'}});await new Promise(r=>setTimeout(r,7000));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
for(const th of ['light','dark'])for(const w of [1440,390]){
 const p=await b.newPage({viewport:{width:w,height:620}});await p.addInitScript(t=>localStorage.setItem('accadon:theme',t),th);await p.goto('http://127.0.0.1:5173/');await p.waitForTimeout(1200);
 if(w<=1000)await p.getByRole('button',{name:/Menu/}).click();
 await p.screenshot({path:`artifacts/glass/lm-closed-${th}-${w}.png`});
 await p.getByRole('button',{name:'Login'}).click();await p.waitForTimeout(500);await p.screenshot({path:`artifacts/glass/lm-open-${th}-${w}.png`});await p.close()}
for(const w of [1440,390]){const p=await b.newPage({viewport:{width:w,height:800}});await p.addInitScript(()=>localStorage.setItem('accadon:theme','light'));await p.goto('http://127.0.0.1:5173/partner');await p.getByLabel('Email',{exact:true}).fill('pending-admin@example.test');await p.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await p.getByRole('button',{name:/Sign in/}).first().click();await p.waitForTimeout(1500);await p.screenshot({path:`artifacts/glass/lm-pending-${w}.png`});console.log(w,await p.locator('.live-error').allInnerTexts());await p.close()}
await b.close();v.kill();s.kill();
