import {chromium} from 'playwright';import {spawn} from 'node:child_process';import {mkdir} from 'node:fs/promises';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 await mkdir('artifacts/ws',{recursive:true});
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext({reducedMotion:'reduce'});
 const p=await ctx.newPage();await p.setViewportSize({width:390,height:844});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.screenshot({path:'artifacts/ws/kit-picker-390.png'});
 const signIn=async e=>{await p.evaluate(async x=>{await fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:x})})},e)};
 await signIn('draws-admin@example.test');
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2000);
 await p.screenshot({path:'artifacts/ws/kit-home2-390.png'});
 // tournament workspace settings
 const t=(await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');return (await r.json()).tournaments})).find(x=>x.name==='Winter Round Robin');
 await p.goto(`http://127.0.0.1:5173/app?event=${t.id}`);await p.waitForTimeout(2200);
 await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/Settings/.test(x.textContent||''));if(b)b.click()});
 await p.waitForTimeout(1200);
 await p.screenshot({path:'artifacts/ws/kit-settings-390.png'});
 await signIn('synthetic-admin@example.test');
 await p.goto('http://127.0.0.1:5173/superadmin');await p.waitForTimeout(2000);
 await p.screenshot({path:'artifacts/ws/kit-console-390.png'});
 console.log('shots written');
}finally{await b?.close();v?.kill();server.kill()}
