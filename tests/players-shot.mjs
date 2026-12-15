import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const width=Number(process.argv[2]||1280),tag=process.argv[3]||String(width);
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();const p=await ctx.newPage();await p.setViewportSize({width,height:1000});
 p.on('pageerror',e=>console.log('PAGEERROR',e.message.slice(0,200)));
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(2600);
 await p.screenshot({path:`artifacts/ws/players-${tag}.png`});
 if(width<700){
  const t=p.locator('.ap-filters-toggle');if(await t.count()){await t.click();await p.waitForTimeout(400);await p.screenshot({path:`artifacts/ws/players-${tag}-filters.png`});await t.click();await p.waitForTimeout(300)}
 }
 const txt=await p.locator('.app-content').innerText().catch(()=>'');
 console.log(tag,'chars',txt.length,'| head:',txt.split('\n').slice(0,3).join(' / '));
 if(width>=900){
  await p.locator('.ap-toggle-view button',{hasText:'List'}).click();await p.waitForTimeout(600);
  await p.screenshot({path:`artifacts/ws/players-${tag}-list.png`});
  await p.locator('.ap-toggle-view button',{hasText:'Tiles'}).click();await p.waitForTimeout(500);
  await p.locator('.ap-tile .ap-icon-btn').first().click();await p.waitForTimeout(1200);
  await p.screenshot({path:`artifacts/ws/players-${tag}-sheet.png`});
  console.log('sheet facts:',await p.locator('.ap-sheet-facts dd').allInnerTexts());
 }
}finally{await b?.close();v?.kill();server.kill()}
