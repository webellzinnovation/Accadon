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
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1500);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 const anon=await b.newContext({viewport:{width:390,height:844}});const q=await anon.newPage();
 await q.goto('http://127.0.0.1:5173/t/'+t.id);await q.waitForTimeout(2500);
 const out=await q.evaluate(()=>{
  const byes=[...document.querySelectorAll('.draw-bye')].map(e=>({text:e.textContent.replace(/\s+/g,' ').trim().slice(0,70),chips:e.querySelectorAll('.draw-chip').length}));
  const body=document.body.textContent;
  const cardsWithBye=[...document.querySelectorAll('.competition-match')].filter(c=>/Bye/.test(c.textContent)).length;
  const byeRows=[...document.querySelectorAll('.wttx-row')].filter(r=>/^Bye$/i.test((r.querySelector('.p b')||{}).textContent||'')).length;
  const byeAsOpponent=[...document.querySelectorAll('.draw-match-rows span')].filter(s=>/^Bye$/i.test(s.textContent.trim())).length;
  const yellowChips=[...document.querySelectorAll('.draw-chip,.ui-chip')].filter(e=>/^Bye$/i.test(e.textContent.trim())).length;
  const dashes=[...document.querySelectorAll('.draw-match-rows b')].filter(e=>/^—$/.test(e.textContent.trim())).length;
  return {byeLines:byes,cardsStillShowingBye:cardsWithBye,byeAsOpponentRows:byeRows,byeAsOpponentName:byeAsOpponent,byeChips:yellowChips,scoreDashes:dashes,privacyEmail:/[\\w.]+@[\\w.]+\\.[a-z]{2,}/i.test(body),privacyPhone:/\\+?\\d{10,}/.test(body)}});
 console.log('PUBLICBYE',JSON.stringify(out));
 const el=await q.locator('.draw-bye').first();
 if(await el.count()){await el.scrollIntoViewIfNeeded();await q.waitForTimeout(400)}
 await q.screenshot({path:'/downloads/public-bye-390.png'});
 console.log('MD5',JSON.stringify({shot:md5('/downloads/public-bye-390.png')}));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
