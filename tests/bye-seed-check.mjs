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
 const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1600);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2000);
 await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await p.waitForTimeout(1600);
 const out=await p.evaluate(()=>{
  const cards=[...document.querySelectorAll('.tour-ws-fixture')];
  const byeCards=cards.filter(c=>/BYE/i.test(c.textContent)&&/Winner of earlier match/.test(c.textContent));
  const byes=[...document.querySelectorAll('.tour-ws-round .draw-bye')].map(e=>e.textContent.replace(/\s+/g,' ').trim());
  const rows=[...document.querySelectorAll('.draw-seed-row')];
  return {fixtureCards:cards.length,
   cardsWithByeAndOpponent:byeCards.length,
   byeLines:byes,
   seedRows:rows.length,
   seedLabels:rows.slice(0,3).map(r=>r.querySelector('span')?.textContent?.replace(/\s+/g,' ').trim()),
   seedSaveDisabled:rows.filter(r=>r.querySelector('button')?.disabled).length,
   playeds:/playeds/.test(document.body.textContent)};
 });
 await p.evaluate(()=>{const el=[...document.querySelectorAll('.tour-ws-round')].find(r=>r.querySelector('.draw-bye'));el&&el.scrollIntoView({block:'start'})});await p.waitForTimeout(500);
 await p.screenshot({path:'/downloads/byeline-390.png'});
 await p.evaluate(()=>{const el=document.querySelector('.draw-seeds');el&&el.scrollIntoView({block:'start'})});await p.waitForTimeout(500);
 await p.screenshot({path:'/downloads/seeds-390.png'});
 await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(1800);
 const foot=await p.evaluate(()=>document.querySelector('.ap-foot')?.textContent?.replace(/\s+/g,' ').trim());
 console.log('CHECK',JSON.stringify({...out,playersFoot:foot,pageErrors:errs.slice(0,2)}));
 console.log('MD5',JSON.stringify({byeline:md5('/downloads/byeline-390.png'),seeds:md5('/downloads/seeds-390.png')}));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
