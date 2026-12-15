import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=async role=>{const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);return p};
 const a=await ctx('academy_admin');
 await a.goto('http://127.0.0.1:5173/app');await a.waitForTimeout(2200);
 const t=await a.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Round Robin')});
 await a.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await a.waitForTimeout(2400);
 await a.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();
 await a.locator('.draw-seed-row').first().waitFor({timeout:15000});
 const gen=a.locator('.tour-ws-draw button',{hasText:/Generate draw/i}).first();
 await gen.waitFor({state:'visible',timeout:15000});
 for(let i=0;i<40;i++){if(await gen.isEnabled())break;await a.waitForTimeout(250)}
 a.once('dialog',d=>d.accept());await gen.click();
 let rows=0;for(let i=0;i<40;i++){rows=await a.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`);if(!r.ok)return 0;return ((await r.json()).matches||[]).length},t.id);if(rows)break;await a.waitForTimeout(250)}
 if(!rows)throw new Error('no match rows');console.log('DRAW ROWS',rows);
 // 1. entries as a parent and as a player
 const entriesOf=async(p,label)=>{const r=await p.evaluate(async id=>{const res=await fetch('/api/live/entries');
  if(!res.ok)return {status:res.status};const j=await res.json();const mine=(j.entries||[]).filter(e=>e.tournament_id===id);
  return {status:res.status,count:mine.length,names:[...new Set(mine.map(e=>e.participant_name))]}},t.id);
  console.log('ENTRIES '+label,JSON.stringify(r));return r};
 await entriesOf(await ctx('parent'),'parent Nikhil');
 await entriesOf(await ctx('player'),'player Aarav');
 // 2. the score dock, from the bracket
 const btns=a.locator('.draw-match-actions button');
 console.log('DOCK BUTTONS',JSON.stringify(await btns.evaluateAll(ns=>ns.map(n=>n.textContent.trim()).slice(0,6))));
 const res=a.locator('.draw-match-actions button',{hasText:/Result/}).first();
 console.log('result buttons',await a.locator('.draw-match-actions button',{hasText:/Result/}).count());
 await res.scrollIntoViewIfNeeded();await res.click();await a.waitForTimeout(1200);
 console.log('SCORE DOCK',JSON.stringify(await a.evaluate(()=>{const d=document.querySelector('.draw-score');return d?d.innerText.replace(/\s+/g,' ').slice(0,140):null})));
 const ins=a.locator('.draw-score input');
 const n=await ins.count();console.log('score inputs',n);
 if(n>=2){
  await ins.nth(0).fill('11');await ins.nth(1).fill('7');
  const sv=a.locator('.draw-score button',{hasText:/save/i}).first();
  console.log('save buttons',await a.locator('.draw-score button').count());
  await sv.click();await a.waitForTimeout(3000);
  const back=await a.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`);const j=await r.json();
   const c=(j.matches||[]).filter(x=>x.status==='completed');
   return {completed:c.length,first:c[0]?[c[0].player_a_name,c[0].score_a,c[0].score_b,c[0].player_b_name,c[0].winner_name]:null}},t.id);
  console.log('READBACK',JSON.stringify(back));
  await a.locator('.tour-ws-draw').first().scrollIntoViewIfNeeded();await a.waitForTimeout(400);
  await a.screenshot({path:'artifacts/ws/pass-scored-390.png'});
 }
 // 3. the parent's path: both children, heading names them
 const p=await ctx('parent');
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2800);
 await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await p.waitForTimeout(1800);
 const ph=await p.evaluate(()=>{const d=document.querySelector('.tour-ws-draw');const h=d?d.querySelector('h3'):null;
  const txt=d?d.innerText:'';return {heading:h?h.innerText.replace(/\s+/g,' ').slice(0,80):null,ishaan:txt.includes('Ishaan Menon'),aarohi:txt.includes('Aarohi Menon'),kavya:txt.includes('Kavya Rao')}});
 console.log('PARENT PATH',JSON.stringify(ph));
 await p.locator('.tour-ws-draw').first().scrollIntoViewIfNeeded();await p.waitForTimeout(400);
 await p.screenshot({path:'artifacts/ws/pass-parent-path-390.png'});
 // 4. a child's own path must not show the sibling
 const pl=await ctx('player');
 await pl.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await pl.waitForTimeout(2600);
 await pl.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await pl.waitForTimeout(1800);
 const ch=await pl.evaluate(()=>{const d=document.querySelector('.tour-ws-draw');const txt=d?d.innerText:'';return {heading:(d?.querySelector('h3')?.innerText||'').replace(/\s+/g,' ').slice(0,60),ishaan:txt.includes('Ishaan Menon'),aarohi:txt.includes('Aarohi Menon'),kavya:txt.includes('Kavya Rao')}});
 console.log('PLAYER PATH',JSON.stringify(ch));
 await pl.screenshot({path:'artifacts/ws/pass-player-path-390.png'});
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,220))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
