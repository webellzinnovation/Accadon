/* After the entrant-profile change: who is named on each tournament surface,
   and can a score be entered from the bracket dock and read back. */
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
 const open=async(role)=>{const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
  return p};
 const a=await open('academy_admin');
 await a.goto('http://127.0.0.1:5173/app');await a.waitForTimeout(2200);
 const t=await a.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Round Robin')});
 await a.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await a.waitForTimeout(2400);
 await a.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await a.waitForTimeout(1500);
 a.once('dialog',d=>d.accept());
 const gen=a.locator('.tour-ws-draw button',{hasText:/Generate draw/i}).first();
 if(await gen.count()){await gen.click();await a.waitForTimeout(3200)}
 const names=await a.evaluate(()=>{const txt=document.body.innerText;return {ishaan:txt.includes('Ishaan Menon'),nikhil:txt.includes('Nikhil Menon'),drawsPlayer:/Draws Player|Cat Player|Series Player/.test(txt)}});
 console.log('ADMIN schedule names',JSON.stringify(names));
 await a.screenshot({path:'artifacts/ws/g-bracket-390.png'});
 for(const [tab,shot] of [['Standings','g-standings-390'],['All Results','g-results-390'],['Participants','g-entries-390']]){
  await a.locator('.tour-ws-tabs [role=tab]').filter({hasText:new RegExp('^'+tab)}).first().click();await a.waitForTimeout(1500);
  const n=await a.evaluate(()=>({ishaan:document.body.innerText.includes('Ishaan Menon'),nikhil:document.body.innerText.includes('Nikhil Menon')}));
  console.log(tab,JSON.stringify(n));await a.screenshot({path:`artifacts/ws/${shot}.png`});
 }
 // score dock on a bracket match
 await a.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await a.waitForTimeout(1500);
 const m=a.locator('.draw-match-rows').filter({hasText:/Ishaan/}).first();
 console.log('matches naming Ishaan',await a.locator('.draw-match-rows').filter({hasText:/Ishaan/}).count());
 if(await m.count()){
  await m.click({force:true});await a.waitForTimeout(1200);
  const dock=await a.evaluate(()=>{const d=document.querySelector('.draw-score');return d?d.innerText.replace(/\s+/g,' ').slice(0,180):null});
  console.log('SCORE DOCK',JSON.stringify(dock));
  const ins=a.locator('.draw-score input');const n=await ins.count();console.log('score inputs',n);
  if(n>=2){await ins.nth(0).fill('11');await ins.nth(1).fill('7');
   const sv=a.locator('.draw-score button',{hasText:/save|record/i}).first();console.log('save',await sv.count());
   if(await sv.count()){await sv.click();await a.waitForTimeout(2800);
    const back=await a.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`);const j=await r.json();
     const c=(j.matches||[]).filter(x=>x.status==='completed');
     return {completed:c.length,sample:c.slice(0,2).map(x=>[x.player_a_name,x.score_a,x.score_b,x.player_b_name,x.winner_name])}},t.id);
    console.log('READBACK',JSON.stringify(back));await a.screenshot({path:'artifacts/ws/g-scored-390.png'})}}
 }
 // the public page
 const pub=await open('player');
 await pub.goto('http://127.0.0.1:5173/app#/t/'+t.id);await pub.waitForTimeout(2600);
 const pn=await pub.evaluate(()=>({ishaan:document.body.innerText.includes('Ishaan Menon'),nikhil:document.body.innerText.includes('Nikhil Menon'),drawsPlayer:/Draws Player|Cat Player|Series Player/.test(document.body.innerText)}));
 console.log('PUBLIC page names',JSON.stringify(pn));
 await pub.screenshot({path:'artifacts/ws/g-public-390.png'});
}finally{try{v.kill()}catch{};try{server.kill()}catch{};try{await b.close()}catch{}}
