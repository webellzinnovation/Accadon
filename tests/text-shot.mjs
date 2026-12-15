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
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1600);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2000);
 await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await p.waitForTimeout(1600);
 const counts=await p.evaluate(()=>{
  const rounds=[...document.querySelectorAll('.tour-ws-round h3')].map(h=>({round:h.childNodes[0]?.textContent?.trim(),count:h.querySelector('small')?.textContent?.trim()}));
  const drawHeads=[...document.querySelectorAll('.tour-ws-draw h3, .draw-panel h2')].map(h=>h.textContent.trim().slice(0,60));
  const fixturesHead=document.querySelector('.tour-page-counts')?.textContent?.trim();
  return {rounds,drawHeads,fixturesHead}});
 console.log('TEXT',JSON.stringify(counts));
 const scrollTo=async sel=>{await p.evaluate(s=>{const el=[...document.querySelectorAll(s)].find(e=>e.textContent.trim().startsWith('FINAL'))||document.querySelector(s);el&&el.scrollIntoView({block:'start'})},sel);await p.waitForTimeout(500)};
 await scrollTo('.tour-ws-round h3');
 await p.screenshot({path:'/downloads/textfix-final-390.png'});
 await p.evaluate(()=>{const el=document.querySelector('.tour-ws-draw h3');el&&el.scrollIntoView({block:'start'})});await p.waitForTimeout(500);
 await p.screenshot({path:'/downloads/textfix-draw-390.png'});
 console.log('MD5',JSON.stringify({final:md5('/downloads/textfix-final-390.png'),draw:md5('/downloads/textfix-draw-390.png')}));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
