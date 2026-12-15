import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const open=async role=>{const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
  return p};
 const a=await open('academy_admin');
 await a.goto('http://127.0.0.1:5173/app');await a.waitForTimeout(2200);
 const t=await a.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Round Robin')});
 await a.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await a.waitForTimeout(2400);
 await a.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();
 await a.locator('.draw-seed-row').first().waitFor({timeout:15000});
 const gen=a.locator('.tour-ws-draw button',{hasText:/Generate draw/i}).first();
 await gen.waitFor({state:'visible',timeout:15000});
 for(let i=0;i<40;i++){if(await gen.isEnabled())break;await a.waitForTimeout(250)}
 a.once('dialog',d=>d.accept());
 await gen.click();
 let rows=0;
 for(let i=0;i<40;i++){rows=await a.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`);if(!r.ok)return 0;return ((await r.json()).matches||[]).length},t.id);if(rows)break;await a.waitForTimeout(250)}
 if(!rows)throw new Error('no match rows after generate');
 console.log('DRAW ROWS',rows);
 const names=async(p,sel,label)=>{
  const r=await p.evaluate(s=>{const el=s?document.querySelector(s):document.body;const txt=(el?el.innerText:'').replace(/\s+/g,' ');return {ishaan:txt.includes('Ishaan Menon'),nikhil:txt.includes('Nikhil Menon'),kavya:txt.includes('Kavya Rao'),seeds:/Draws Player|Cat Player|Series Player/.test(txt)}},sel);
  console.log(label,JSON.stringify(r));};
 const shoot=async(p,sel,path)=>{try{await p.locator(sel).first().scrollIntoViewIfNeeded({timeout:4000})}catch{}await p.waitForTimeout(400);await p.screenshot({path})};
 await shoot(a,'.tour-ws-draw','artifacts/ws/f-bracket-390.png');
 await names(a,'.tour-ws-draw','BRACKET');
 for(const pair of [['Standings','f-standings-390'],['All Results','f-results-390']]){
  await a.locator('.tour-ws-tabs [role=tab]').filter({hasText:new RegExp('^'+pair[0])}).first().click();
  await a.waitForTimeout(1800);
  await shoot(a,'.tour-page-card','artifacts/ws/'+pair[1]+'.png');
  await names(a,'.tour-page-card',pair[0].toUpperCase());
 }
 await a.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();
 await a.waitForTimeout(1500);
 const rr=a.locator('.draw-match-rows');
 console.log('bracket rows',await rr.count(),'naming Ishaan',await rr.filter({hasText:/Ishaan/}).count());
 const first=rr.filter({hasText:/Ishaan/}).first();
 if(await first.count()){
  await first.scrollIntoViewIfNeeded();
  await first.click();
  await a.waitForTimeout(1200);
  console.log('SCORE DOCK',JSON.stringify(await a.evaluate(()=>{const d=document.querySelector('.draw-score');return d?d.innerText.replace(/\s+/g,' ').slice(0,150):null})));
  const ins=a.locator('.draw-score input');
  const n=await ins.count();
  console.log('inputs',n);
  if(n>=2){
   await ins.nth(0).fill('11');
   await ins.nth(1).fill('7');
   const sv=a.locator('.draw-score button',{hasText:/save|record/i}).first();
   console.log('save buttons',await sv.count());
   if(await sv.count()){
    await sv.click();
    await a.waitForTimeout(3000);
    const back=await a.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`);const j=await r.json();const c=(j.matches||[]).filter(x=>x.status==='completed');return {completed:c.length,first:c[0]?[c[0].player_a_name,c[0].score_a,c[0].score_b,c[0].player_b_name,c[0].winner_name]:null}},t.id);
    console.log('READBACK',JSON.stringify(back));
    await shoot(a,'.tour-ws-draw','artifacts/ws/f-scored-390.png');
   }
  }
 }
 const pl=await open('player');
 await pl.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);
 await pl.waitForTimeout(2600);
 await pl.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();
 await pl.waitForTimeout(1800);
 await shoot(pl,'.tour-ws-draw','artifacts/ws/f-path-390.png');
 await names(pl,'.tour-ws-draw','PLAYER PATH');
 const pub=await open('player');
 await pub.goto('http://127.0.0.1:5173/app#/t/'+t.id);
 await pub.waitForTimeout(2600);
 await pub.screenshot({path:'artifacts/ws/f-public-390.png'});
 await names(pub,null,'PUBLIC');
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
