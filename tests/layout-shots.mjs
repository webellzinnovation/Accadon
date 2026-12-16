/* The two screens the design is being confirmed on, at phone and desktop width. */
import {chromium} from 'playwright';import {spawn} from 'node:child_process';import fs from 'node:fs';import crypto from 'node:crypto';
const md5=p=>crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex');
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const ready=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('to')),90000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let b,v;const shots=[];
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await ready(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await sleep(200)}}
 for(const w of [390,1280]){
  const c=await b.newContext({viewport:{width:w,height:w===390?844:900},hasTouch:w<600,isMobile:w<600,deviceScaleFactor:1});
  // academy admin players
  let p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/app');await sleep(400);
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'free-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/app');await sleep(3000);
  const okPlayers=await p.evaluate(()=>{const cands=[...document.querySelectorAll('.live-sidebar nav button, .tb-drawer button, .rm-dock button')].filter(x=>/^players$/i.test(x.textContent.trim()));if(!cands.length)return false;cands[0].click();return true});
  await sleep(2000);
  const f1=`/downloads/layout-players-${w}.png`;await p.screenshot({path:f1,fullPage:false});
  shots.push({name:`players-${w}`,file:f1,md5:md5(f1),h1:await p.evaluate(()=>document.querySelector('h1')?.textContent||''),clicked:okPlayers});
  await p.close();
  // console overview
  p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/app');await sleep(400);
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'synthetic-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/superadmin');await sleep(3200);
  const f2=`/downloads/layout-console-${w}.png`;await p.screenshot({path:f2,fullPage:false});
  shots.push({name:`console-${w}`,file:f2,md5:md5(f2),h1:await p.evaluate(()=>document.querySelector('h1')?.textContent||'')});
  await p.close();
  await c.close();
 }
 console.log('SHOTS '+JSON.stringify(shots));
}catch(e){console.error('FAILED',String(e).slice(0,180))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
