import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1'}});
await new Promise(r=>{server.stdout.on('data',d=>{if(/listening|ready|http/i.test(String(d)))r()});setTimeout(r,5000)});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});await new Promise(r=>setTimeout(r,3000));
let fails=0;const bad=m=>{fails++;console.log('FAIL',m)};
try{const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--use-angle=swiftshader']});
for(const width of [1440,390]){const page=await browser.newPage({viewport:{width,height:1000}});
 await page.goto('http://127.0.0.1:5173/');
 const r=await page.context().request.post('http://127.0.0.1:5173/api/live/auth/login',{data:{email:process.env.PL_EMAIL||'draws-player@example.test',password:'Browser-test-only-password'}});console.log('login',r.status());
 await page.goto('http://127.0.0.1:5173/#/app');await page.waitForTimeout(1500);
 await page.screenshot({path:`/tmp/regdbg-${width}.png`});}
await browser.close()}finally{server.kill();vite.kill()}
console.log(fails?'FAIL':'done')
