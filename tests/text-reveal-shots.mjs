import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const SHOT=process.env.SHOT||'after';
const v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const s=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:'ignore',env:{...process.env,FIXTURE_PAYMENTS:'1',FIXTURE_DRAWS:'1'}});
await new Promise(r=>setTimeout(r,8000));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
async function burst(p,name){
 for(let i=1;i<=5;i++){await p.screenshot({path:`artifacts/glass/tr-${name}-${SHOT}-f${i}.png`});await p.waitForTimeout(70)}
 await p.waitForTimeout(1800);
 await p.screenshot({path:`artifacts/glass/tr-${name}-${SHOT}-done.png`});
 const txt=await p.evaluate(()=>[...document.querySelectorAll('h1,h2,.eyebrow')].slice(0,6).map(e=>({t:e.textContent,mark:e.dataset.revealFinal?'1':''})));
 console.log(name,SHOT,JSON.stringify(txt));
}
for(const w of [1440,390]){
 let p=await b.newPage({viewport:{width:w,height:900}});
 await p.goto('http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
 await burst(p,`land-${w}`);await p.close();
 p=await b.newPage({viewport:{width:w,height:900}});
 await p.goto('http://127.0.0.1:5173/app',{waitUntil:'domcontentloaded'});
 await p.locator('.live-form-card form').waitFor();
 await p.screenshot({path:`artifacts/glass/tr-login-${w}-${SHOT}-f0.png`});
 await p.waitForTimeout(120);
 await p.screenshot({path:`artifacts/glass/tr-login-${w}-${SHOT}-f1.png`});
 await p.waitForTimeout(1800);
 await p.screenshot({path:`artifacts/glass/tr-login-${w}-${SHOT}-done.png`});
 console.log('login',w,SHOT,JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('h1,h2,.eyebrow')].slice(0,4).map(e=>e.textContent))));
 await p.close();
}
const p=await b.newPage({viewport:{width:1440,height:900}});
await p.goto('http://127.0.0.1:5173/superadmin');
await p.getByLabel('Email',{exact:true}).fill('synthetic-admin@example.test');
await p.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
await p.getByRole('button',{name:'Sign in ↗',exact:true}).click();
await p.locator('.live-role').waitFor();
await p.waitForTimeout(60);
for(let i=1;i<=4;i++){await p.screenshot({path:`artifacts/glass/tr-console-1440-${SHOT}-f${i}.png`});await p.waitForTimeout(80)}
await p.waitForTimeout(1600);
await p.screenshot({path:`artifacts/glass/tr-console-1440-${SHOT}-done.png`});
console.log('console',SHOT,JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.live-page-heading h1')].map(e=>e.textContent))));
await p.close();
await b.close();v.kill();s.kill();
