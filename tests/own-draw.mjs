/* Generate the draw on the fixture event as its admin, then check what a player
   and a parent see at the event URL: their own path, and nothing wider. */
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
 // 1. admin generates the draw on the round robin event
 const a=await open('academy_admin');
 await a.goto('http://127.0.0.1:5173/app');await a.waitForTimeout(2200);
 const t=await a.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Round Robin')});
 await a.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await a.waitForTimeout(2400);
 await a.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await a.waitForTimeout(1600);
 a.once('dialog',d=>d.accept());
 const gen=a.locator('button',{hasText:/Regenerate from accepted entries/i}).first();
 console.log('generate button present',await gen.count());
 if(await gen.count()){await gen.click({timeout:6000});await a.waitForTimeout(3000)}
 const admin=await a.evaluate(()=>({fixtures:document.querySelectorAll('.tour-ws-fixture').length,rows:[...document.querySelectorAll('.tour-ws-fixture-main')].map(n=>n.innerText.replace(/\s+/g,' ').trim()).slice(0,4)}));
 console.log('ADMIN fixtures',admin.fixtures,JSON.stringify(admin.rows));
 // 2. the player at the same event URL
 const pl=await open('player');
 await pl.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await pl.waitForTimeout(3000);
 const pv=await pl.evaluate(()=>({path:!!document.body.innerText.includes('Your path'),fixtures:document.querySelectorAll('.tour-ws-fixture').length,text:document.body.innerText.replace(/\s+/g,' ').slice(0,320)}));
 console.log('PLAYER path',pv.path,'fixtures',pv.fixtures);
 console.log('PLAYER text',JSON.stringify(pv.text.slice(0,240)));
 await pl.screenshot({path:'artifacts/ws/player-path-390.png'});
 // 3. the parent at the same event URL
 const pa=await open('family');
 await pa.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await pa.waitForTimeout(3000);
 const pn=await pa.evaluate(()=>({event:!!document.querySelector('.tour-page-hero'),kids:/Your kids/.test(document.body.innerText),text:document.body.innerText.replace(/\s+/g,' ').slice(0,260)}));
 console.log('FAMILY event page',pn.event,'kids list',pn.kids);
 console.log('FAMILY text',JSON.stringify(pn.text.slice(0,220)));
 await pa.screenshot({path:'artifacts/ws/family-event-390.png'});
}finally{try{v.kill()}catch{};try{server.kill()}catch{};try{await b.close()}catch{}}
