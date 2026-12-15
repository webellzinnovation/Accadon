/* Generate the draw from the panel as the organiser, then prove: the draw has
   rows, a score panel opens on a real match, and a score entered reads back. */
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
 const c=await b.newContext({viewport:{width:768,height:1024}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2200);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Round Robin')});
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2400);
 await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await p.waitForTimeout(1600);
 p.once('dialog',d=>d.accept());
 const gen=p.locator('.tour-ws-draw button',{hasText:/Generate draw/i}).first();
 console.log('generate control',await gen.count());
 await gen.click({timeout:8000});await p.waitForTimeout(3500);
 const after=await p.evaluate(()=>({fixtures:document.querySelectorAll('.tour-ws-fixture').length,
  panel:document.querySelector('.tour-ws-draw')?.innerText.replace(/\s+/g,' ').slice(0,200)}));
 console.log('AFTER fixtures',after.fixtures,'panel',JSON.stringify(after.panel));
 // the draw straight from the API, which is the same read the panel does
 const api=await p.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`);const j=await r.json();
  return {matches:(j.matches||[]).length,sample:(j.matches||[]).slice(0,3).map(m=>({round:m.round,a:m.player_a_name,b:m.player_b_name,status:m.status,id:m.id}))}},t.id);
 console.log('API matches',api.matches,JSON.stringify(api.sample));
 // open a match in the bracket and enter a score on it
 const m=p.locator('.draw-match-rows').filter({hasText:/v /}).first();
 console.log('bracket matches',await p.locator('.draw-match-rows').count());
 await m.click();await p.waitForTimeout(1200);
 const dockText=await p.evaluate(()=>{const d=document.querySelector('.draw-score');return d?d.innerText.replace(/\s+/g,' ').slice(0,200):null});
 console.log('SCORE PANEL',JSON.stringify(dockText));
 await p.screenshot({path:'artifacts/ws/score-panel-768.png'});
 const inputs=p.locator('.draw-score input');
 const n=await inputs.count();console.log('score inputs',n);
 if(n>=2){
  await inputs.nth(0).fill('11');await inputs.nth(1).fill('7');
  const save=p.locator('.draw-score button',{hasText:/save|record/i}).first();
  console.log('save buttons',await p.locator('.draw-score button').count(), await save.count());
  if(await save.count()){await save.click();await p.waitForTimeout(2800)}
  const back=await p.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`);const j=await r.json();
   const c=(j.matches||[]).filter(x=>x.status==='completed');
   return {completed:c.length,sample:c.slice(0,2).map(x=>({a:x.player_a_name,b:x.player_b_name,sa:x.score_a,sb:x.score_b,winner:x.winner_name}))}},t.id);
  console.log('READBACK',JSON.stringify(back));
 }
}finally{try{v.kill()}catch{};try{server.kill()}catch{};try{await b.close()}catch{}}
