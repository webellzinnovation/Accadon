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
 const ctx=await b.newContext();
 for(const width of [768,390]){
  const p=await ctx.newPage();await p.setViewportSize({width,height:width<500?844:900});
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/academy/dashboard');await p.waitForTimeout(1600);
  await p.click('.rm-dock-centre');await p.waitForTimeout(500);
  const cs=await p.evaluate(()=>{const el=document.querySelector('.cr-sheet');const c=getComputedStyle(el);return {bg:c.backgroundColor,border:c.borderTopWidth+' '+c.borderTopColor,radius:c.borderRadius,color:c.color}});
  console.log(width,JSON.stringify(cs));
  await p.screenshot({path:`artifacts/ws/sheet-${width}.png`});
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
