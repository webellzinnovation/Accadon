import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import fs from 'node:fs';import crypto from 'node:crypto';
const md5=p=>crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex');
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const c=await b.newContext({viewport:{width:390,height:900}});const p=await c.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,140)));
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1500);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2200);
 const info=await p.evaluate(()=>{const h=document.querySelector('.tour-page-hero');
  const g=s=>document.querySelector(s);
  return {heroPresent:!!h,pills:document.querySelectorAll('.tour-page-hero .ui-chip').length,
   factsRows:document.querySelectorAll('.tph-facts>div').length,heroFigure:g('.tph-hero strong')?.textContent,
   metaLine:g('.tph-meta')?.textContent}});
 await p.locator('.tour-page-hero').first().screenshot({path:'/downloads/card-event-390.png'});
 await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await p.waitForTimeout(1600);
 const mc=await p.evaluate(()=>{const m=document.querySelector('.wttx-match')||document.querySelector('.draw-match');if(!m)return null;
  m.scrollIntoView({block:'center'});return {cls:m.className,rows:m.querySelectorAll('.wttx-row,.draw-match-rows>div').length}});
 await p.waitForTimeout(600);
 const el=p.locator('.wttx-match').first();const el2=p.locator('.draw-match').first();
 if(await el.count())await el.screenshot({path:'/downloads/card-match-390.png'});
 else if(await el2.count())await el2.screenshot({path:'/downloads/card-match-390.png'});
 console.log('INFO',JSON.stringify({...info,match:mc,errs:errs.slice(0,2)}));
 const files=['/downloads/card-event-390.png','/downloads/card-match-390.png'].filter(f=>fs.existsSync(f));
 console.log('MD5',JSON.stringify(Object.fromEntries(files.map(f=>[f.split('/').pop(),md5(f)]))));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
