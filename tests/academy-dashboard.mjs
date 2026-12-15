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
 const p=await ctx.newPage();await p.setViewportSize({width:390,height:844});p.on('pageerror',e=>console.log('PAGEERROR',e.message.slice(0,200)));p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,200))});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2000);
 await p.evaluate(()=>{const b=[...document.querySelectorAll('.app-nav button')].find(x=>/Dashboard/.test(x.textContent||''));if(b)b.click()});await p.waitForTimeout(1500);
 const txt=await p.locator('body').innerText();
 console.log('cards:',/Enrolled players/.test(txt),'| needs:',/Needs attention/.test(txt),'| sessions:',/Today.s sessions/.test(txt),'| money:',/Money this month/.test(txt),'| players table:',/Sessions left/.test(txt));
 await p.screenshot({path:'artifacts/ws/academy-dash-390-top.png'});
 await p.evaluate(()=>window.scrollTo(0,700));await p.waitForTimeout(300);
 await p.screenshot({path:'artifacts/ws/academy-dash-390-scrolled.png'});
 await p.evaluate(()=>window.scrollTo(0,1500));await p.waitForTimeout(300);
 await p.screenshot({path:'artifacts/ws/academy-dash-390-bottom.png'});
 const d=await ctx.newPage();await d.setViewportSize({width:1440,height:1000});
 await d.goto('http://127.0.0.1:5173/app');await d.waitForTimeout(2000);
 await d.evaluate(()=>{const b=[...document.querySelectorAll('.app-nav button')].find(x=>/Dashboard/.test(x.textContent||''));if(b)b.click()});await d.waitForTimeout(1500);
 await d.screenshot({path:'artifacts/ws/academy-dash-desktop.png'});
 console.log('shots written');
}finally{await b?.close();v?.kill();server.kill()}
