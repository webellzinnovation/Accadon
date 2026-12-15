import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();const p=await ctx.newPage();await p.setViewportSize({width:390,height:844});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'coach'})}));
 await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(2000);
 console.log('meta',JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.ap-tile-meta')].slice(0,3).map(e=>e.textContent))));
 await p.goto('http://127.0.0.1:5173/academy/dashboard');await p.waitForTimeout(1600);
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/academy/dashboard');await p.waitForTimeout(1800);
 console.log('notes',JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.dx-stat-note')].map(e=>({t:e.textContent.trim(),color:getComputedStyle(e).color,size:getComputedStyle(e).fontSize})))));
 console.log('html',await p.evaluate(()=>getComputedStyle(document.documentElement).backgroundColor));
}finally{await b?.close();v?.kill();server.kill()}
