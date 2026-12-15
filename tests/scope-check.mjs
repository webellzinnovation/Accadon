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
 const ctx=async(role,width=390)=>{const c=await b.newContext({viewport:{width,height:844}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  if(role)await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
  return p};
 const byEmail=async(email)=>{const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin');await p.waitForTimeout(1200);
  await p.fill('input[type=email]',email);await p.fill('input[type=password]','Browser-test-only-password');
  await p.locator('button[type=submit]').first().click();await p.waitForTimeout(3000);return p};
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
 if(!rows)throw new Error('no match rows');
 console.log('DRAW ROWS',rows);
 // 1. the bracket: fixture titles
 const titles=await a.evaluate(()=>{const t=document.body.innerText;
  return {seedName:/Draws Player|Cat Player|Series Player/.test(t),firstRows:[...document.querySelectorAll('.draw-match-rows')].slice(0,3).map(n=>n.innerText.replace(/\s+/g,' ').slice(0,70))}});
 console.log('BRACKET TITLES',JSON.stringify(titles));
 await a.locator('.tour-ws-draw').first().scrollIntoViewIfNeeded();await a.waitForTimeout(400);
 await a.screenshot({path:'artifacts/ws/after-bracket-390.png'});
 // 2. the entry list at 390
 await a.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Participants/}).first().click();await a.waitForTimeout(1800);
 const part=await a.evaluate(()=>{const sc=[];for(const el of document.querySelectorAll('body *')){const st=getComputedStyle(el);if((st.overflowX==='auto'||st.overflowX==='scroll')&&el.scrollWidth>el.clientWidth+1)sc.push({cls:(el.className||'').toString().slice(0,30),sw:el.scrollWidth,cw:el.clientWidth})}
  const cells=[...document.querySelectorAll('.tour-page-table tbody tr:first-child th,.tour-page-table tbody tr:first-child td')].map(c=>Math.round(c.getBoundingClientRect().right));
  return {scrollers:sc,cells,vw:innerWidth}});
 console.log('PARTICIPANTS 390',JSON.stringify(part));
 await a.locator('.tour-page-table').scrollIntoViewIfNeeded();await a.waitForTimeout(400);
 await a.screenshot({path:'artifacts/ws/after-participants-390.png'});
 // 3. the response-level privacy assertions
 const check=async(p,label)=>{
  const r=await p.evaluate(async id=>{
   const en=await (await fetch('/api/live/entries')).json();
   const mine=[...new Set((en.entries||[]).filter(e=>e.tournament_id===id).map(e=>e.profile_id).filter(Boolean))];
   const d=await fetch(`/api/live/tournaments/${id}/draw`);
   if(!d.ok)return {status:d.status,mine,matches:0,offenders:[]};
   const j=await d.json();
   const ms=j.matches||[];
   const offenders=ms.filter(m=>!mine.includes(m.player_a)&&!mine.includes(m.player_b)).map(m=>[m.player_a_name,m.player_b_name]);
   return {status:d.status,mine,matches:ms.length,offenders:offenders.slice(0,3),offenderCount:offenders.length,ownOnly:j.own_only}},t.id);
  console.log('SCOPE '+label,JSON.stringify(r));return r};
 await check(await ctx('player'),'player Aarav');
 await check(await ctx('parent'),'parent Nikhil');
 const anita=await byEmail('parent-two@example.test');
 const who=await anita.evaluate(async()=>{const m=await fetch('/api/live/me').catch(()=>null);return m&&m.ok?(await m.json()).user?.email||'signed in':'unknown'});
 console.log('ANITA sign-in',who);
 await check(anita,'parent Anita');
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
