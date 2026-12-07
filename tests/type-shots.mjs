import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const MODE=process.env.MODE||'local';const TAG=process.env.TAG||'after';
let server,vite;if(MODE==='local'){server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});await new Promise(r=>server.stdout.on('data',d=>String(d).includes('READY')&&r()))}
const base=MODE==='local'?'http://127.0.0.1:5173':'https://accadon.onrender.com';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const w of [1440,390]){const p=await b.newPage({viewport:{width:w,height:900}});
 for(const [u,n] of [['/#/','home'],['/#/t/445bcf59-a896-4ad7-abc1-637c98440665','tournament']]){await p.goto(base+u,{waitUntil:'networkidle',timeout:90000});await p.waitForTimeout(1500);await p.screenshot({path:`artifacts/wizard/type-${TAG}-${n}-${w}.png`,fullPage:false})}
 if(MODE==='local'&&w===1440){await p.goto(base+'/partner');await p.getByLabel('Email',{exact:true}).fill('synthetic-admin@example.test').catch(()=>{});}
 await p.close()}
await b.close();if(server){server.kill();vite.kill()}process.exit(0)
