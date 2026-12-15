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
 for(const width of [390,768]){
  const p=await ctx.newPage();await p.setViewportSize({width,height:width<500?844:1024});
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/academy/dashboard');await p.waitForTimeout(1800);
  console.log(width,'tiles',JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.dx-stats article')].map(a=>{const ic=a.querySelector('.dx-stat-icon');return {cardH:Math.round(a.getBoundingClientRect().height),cardR:getComputedStyle(a).borderTopLeftRadius,iconR:ic?getComputedStyle(ic).borderTopLeftRadius:null,iconW:ic?Math.round(ic.getBoundingClientRect().width):null}}))));
  await p.screenshot({path:`artifacts/ws/r-tiles-${width}.png`});
  await p.goto('http://127.0.0.1:5173/academy/account');await p.waitForTimeout(1600);
  console.log(width,'account',JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.ap-acct-card')].map(a=>({h:Math.round(a.getBoundingClientRect().height),r:getComputedStyle(a).borderTopLeftRadius,inputR:a.querySelector('input')?getComputedStyle(a.querySelector('input')).borderTopLeftRadius:null,chipR:a.querySelector('.ap-paid,.ap-neutral,.ap-count')?getComputedStyle(a.querySelector('.ap-paid,.ap-neutral,.ap-count')).borderTopLeftRadius:null})))));
  await p.screenshot({path:`artifacts/ws/r-acct-${width}.png`});
  await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(1500);
  console.log(width,'inputs',JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]),select')].slice(0,8).map(i=>({tag:i.tagName.toLowerCase(),cls:String(i.className).slice(0,22),r:getComputedStyle(i).borderTopLeftRadius,h:Math.round(i.getBoundingClientRect().height)})))));
  await p.screenshot({path:`artifacts/ws/r-inputs-${width}.png`});
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
