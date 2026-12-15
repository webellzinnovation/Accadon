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
 const ctx=async(role,width=390)=>{const c=await b.newContext({viewport:{width,height:844}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);return p};
 const gen=async(p,name)=>{await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2200);
  const t=await p.evaluate(async n=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name===n)},name);
  await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2400);
  await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();
  await p.locator('.draw-seed-row').first().waitFor({timeout:15000});
  const g=p.locator('.tour-ws-draw button',{hasText:/Generate draw/i}).first();
  if(await g.count()){await g.waitFor({state:'visible',timeout:10000});
   for(let i=0;i<40;i++){if(await g.isEnabled())break;await p.waitForTimeout(250)}
   p.once('dialog',d=>d.accept());await g.click();
   let rows=0;for(let i=0;i<40;i++){rows=await p.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`);if(!r.ok)return 0;return ((await r.json()).matches||[]).length},t.id);if(rows)break;await p.waitForTimeout(250)}
   if(!rows)throw new Error('no rows for '+name);
   console.log('ROWS '+name,rows)}
  return t};
 const a=await ctx('academy_admin');
 // the admin dock, at 390 and 320
 await a.goto('http://127.0.0.1:5173/app');await a.waitForTimeout(2400);
 const dock390=await a.evaluate(()=>[...document.querySelectorAll('.rm-dock button')].map(b=>b.textContent.trim()).filter(Boolean));
 console.log('DOCK 390',JSON.stringify(dock390));
 await a.screenshot({path:'artifacts/ws/shot-dock-390.png'});
 await a.setViewportSize({width:320,height:720});await a.waitForTimeout(1200);
 const dock320=await a.evaluate(()=>[...document.querySelectorAll('.rm-dock button')].map(b=>b.textContent.trim()).filter(Boolean));
 console.log('DOCK 320',JSON.stringify(dock320));
 await a.screenshot({path:'artifacts/ws/shot-dock-320.png'});
 await a.setViewportSize({width:390,height:844});
 // a bye in the knockout draw
 const ko=await gen(a,'Winter Knockout');
 await a.waitForTimeout(1200);
 const byeInfo=await a.evaluate(()=>{const b=[...document.querySelectorAll('.draw-bye')];return {byeLines:b.map(n=>n.innerText.replace(/\s+/g,' ').slice(0,60)),
  byeButtons:[...document.querySelectorAll('.draw-bye button')].length}});
 console.log('BYE',JSON.stringify(byeInfo));
 await a.locator('.tour-ws-draw').first().scrollIntoViewIfNeeded();await a.waitForTimeout(400);
 await a.screenshot({path:'artifacts/ws/shot-bye-390.png'});
 // the player's own path, scrolled to the panel
 const pl=await ctx('player');
 await pl.goto('http://127.0.0.1:5173/app#/app/tournaments/'+ko.id);await pl.waitForTimeout(2400);
 await pl.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await pl.waitForTimeout(1800);
 const heading=await pl.evaluate(()=>{const d=document.querySelector('.tour-ws-draw');return d?(d.querySelector('h3')?.innerText||'').replace(/\s+/g,' ').slice(0,70):null});
 console.log('PLAYER PANEL HEADING',JSON.stringify(heading));
 await pl.locator('.tour-ws-draw').first().scrollIntoViewIfNeeded();await pl.waitForTimeout(500);
 await pl.screenshot({path:'artifacts/ws/shot-player-path-390.png'});
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
