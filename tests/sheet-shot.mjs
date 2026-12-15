import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();const p=await ctx.newPage();await p.setViewportSize({width:1280,height:900});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(2200);
 console.log('tile buttons:',await p.locator('.ap-tile').first().locator('button').count());
 console.log('progress:',JSON.stringify(await p.locator('.ap-tile').nth(1).locator('.ap-progress').evaluate(el=>({h:el.getBoundingClientRect().height,w:el.getBoundingClientRect().width,fill:el.firstElementChild.getBoundingClientRect().width,bg:getComputedStyle(el).backgroundColor}))));
 console.log('tile height:',await p.locator('.ap-tile').first().evaluate(el=>Math.round(el.getBoundingClientRect().height)));
 await p.locator('.ap-tile').first().locator('.ap-icon-btn').click();await p.waitForTimeout(500);
 await p.screenshot({path:'artifacts/ws/player-sheet.png'});
 console.log('sheet facts:',await p.locator('.ap-sheet-facts dd').allInnerTexts());
 await p.locator('.app-dialog .button.primary').click();await p.waitForTimeout(900);
 console.log('flash:',await p.locator('.ap-flash').innerText().catch(()=>'none'));
}finally{await b?.close();v?.kill();server.kill()}
