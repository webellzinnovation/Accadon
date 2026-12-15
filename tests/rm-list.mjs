import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
const widths=process.argv.slice(2).map(Number);
mkdirSync('artifacts/ws',{recursive:true});
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();
 for(const width of widths){
  const h=width<500?844:width<900?1024:900;
  const p=await ctx.newPage();await p.setViewportSize({width,height:h});
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(2200);await p.getByRole('button',{name:/list/i}).first().click();await p.waitForTimeout(700);
  await p.screenshot({path:`artifacts/ws/list-rm${width}.png`});
  await p.evaluate(()=>window.scrollTo(0,420));await p.waitForTimeout(500);
  await p.screenshot({path:`artifacts/ws/list-rm${width}-b.png`});
  console.log('SHOT',width);
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
