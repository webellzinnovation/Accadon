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
 if(!rows)throw new Error('no rows');console.log('DRAW ROWS',rows);
 const classes=await a.evaluate(()=>[...new Set([...document.querySelectorAll('[class*="draw-"]')].map(n=>n.className.toString().split(' ')[0]))].slice(0,14));
 console.log('BRACKET CLASSES',JSON.stringify(classes));
 const firstMatch=await a.evaluate(()=>{const n=document.querySelector('.draw-matches');return n?n.innerText.replace(/\s+/g,' ').slice(0,180):null});
 console.log('BRACKET TEXT',JSON.stringify(firstMatch));
 const p=await ctx('parent');
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2800);
 const r=await p.evaluate(async id=>{const d=await fetch(`/api/live/tournaments/${id}/draw`);
  if(!d.ok)return {status:d.status};const j=await d.json();const ms=j.matches||[];
  const names=ms.map(m=>[m.player_a_name,m.player_b_name]);
  const withoutChild=names.filter(([x,y])=>x!=='Ishaan Menon'&&y!=='Ishaan Menon');
  const guardian=names.filter(([x,y])=>x==='Nikhil Menon'||y==='Nikhil Menon');
  return {status:d.status,ownOnly:j.own_only,matches:ms.length,withoutChild:withoutChild.length,sample:withoutChild.slice(0,3),guardianNamed:guardian.length}},t.id);
 console.log('SCOPE parent Nikhil',JSON.stringify(r));
 await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await p.waitForTimeout(1800);
 await p.locator('.tour-ws-draw').first().scrollIntoViewIfNeeded();await p.waitForTimeout(400);
 await p.screenshot({path:'artifacts/ws/after-parent-path-390.png'});
 const ptext=await p.evaluate(()=>{const d=document.querySelector('.tour-ws-draw');return d?d.innerText.replace(/\s+/g,' ').slice(0,200):null});
 console.log('PARENT PANEL',JSON.stringify(ptext));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
