import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

/* The bell, wired end to end: an entry notifies the organiser, a scheduled
   fixture notifies the table umpire, a score notifies the players, and each one
   opens the page it is about. */

const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let browser,vite;
try{
 await mkdir('artifacts/ws',{recursive:true});
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const p=await ctx.newPage();
 const call=async(path,method='GET',body)=>p.evaluate(async([path,method,body])=>{const r=await fetch('/api/live'+path,{method,headers:{'Content-Type':'application/json'},credentials:'same-origin',body:body?JSON.stringify(body):undefined});let j=null;try{j=await r.json()}catch{}return{ok:r.ok,status:r.status,body:j}},[path,method,body]);
 const signIn=async email=>{const ok=await p.evaluate(async e=>{const r=await fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:e})});return r.ok},email);assert(ok,`sign in ${email}`)};
 const notes=async()=>((await call('/notifications')).body.notifications||[]);
 await p.goto('http://127.0.0.1:5173/signin-as');

 // an entry by a player notifies the event's organiser
 await signIn('draws-admin@example.test');
 const se=(await call('/tournaments')).body.tournaments.find(t=>t.name==='Winter Round Robin');
 await signIn('draws-p5@example.test');
 const entry=await call('/entries','POST',{tournament_id:se.id});
 console.log('entry:',entry.status);
 assert.equal(entry.status,201);
 await signIn('draws-admin@example.test');
 const adminNotes=await notes();
 const entryNote=adminNotes.find(n=>n.kind==='entry_received');
 console.log('organiser got:',entryNote?`${entryNote.title} — ${entryNote.body} → ${entryNote.link}`:'nothing');
 assert(entryNote&&/Winter Round Robin/.test(entryNote.body),'organiser notified of the entry');

 // the bell shows it and opens the entry page
 await p.goto('http://127.0.0.1:5173/app');
 await p.waitForTimeout(1800);
 const badge=await p.locator('.notif-count').innerText();
 console.log('bell count:',badge);
 await p.locator('.notif-button').click();
 await p.locator('.notif-item').first().waitFor();
 const items=await p.locator('.notif-item').allInnerTexts();
 console.log('bell items:',items.map(i=>i.replace(/\s+/g,' ').slice(0,80)).join(' | '));
 await p.locator('.notif-item').first().click();
 await p.waitForTimeout(900);
 const url=p.url();
 console.log('opened:',url);
 assert(/tab=participants/.test(url),'entry notice opens the participants page');

 // scheduling a fixture notifies the table umpire
 const draw=await call(`/tournaments/${se.id}/draw`,'POST',{format:'round_robin'});
 assert.equal(draw.status,201);
 const matches=(await call(`/tournaments/${se.id}/draw`)).body.matches.filter(m=>m.player_a&&m.player_b);
 assert(matches.length,'fixture to schedule');
 const sched=await call(`/matches/${matches[0].id}/schedule`,'PATCH',{court:'Table 1'});
 assert.equal(sched.status,200);
 await signIn('umpire@example.test');
 const umpNotes=await notes();
 const readyNote=umpNotes.find(n=>n.kind==='fixture_ready');
 console.log('umpire got:',readyNote?`${readyNote.title} — ${readyNote.body} → ${readyNote.link}`:'nothing');
 assert(readyNote,'umpire notified the fixture is ready');

 // scoring notifies the players
 const score=await call(`/matches/${matches[0].id}/score`,'POST',{result_type:'played',sets:[{a:21,b:15},{a:21,b:18}]});
 console.log('score:',score.status,JSON.stringify(score.body).slice(0,80));
 assert.equal(score.status,200);
 await signIn('draws-p1@example.test');
 const playerNotes=await notes();
 const resultNote=playerNotes.find(n=>n.kind==='match_result');
 console.log('player got:',resultNote?`${resultNote.title} — ${resultNote.body} → ${resultNote.link}`:'nothing');
 assert(resultNote,'player notified of the result');

 // assigning an umpire notifies that account with a destination
 await signIn('draws-admin@example.test');
 const assign=await call(`/tournaments/${se.id}/staff`,'POST',{email:'draws-p2@example.test',role:'umpire'});
 console.log('assign:',assign.status,JSON.stringify(assign.body).slice(0,90));
 await signIn('draws-p2@example.test');
 const assignNote=(await notes()).find(n=>n.kind==='umpire_assigned');
 console.log('assigned player got:',assignNote?`${assignNote.title} — ${assignNote.body} → ${assignNote.link}`:'nothing');
 assert(assignNote,'umpire assignment notified');

 // and the bell on a phone
 const phone=await ctx.newPage();await phone.setViewportSize({width:390,height:844});
 await phone.goto('http://127.0.0.1:5173/live-preview');await phone.waitForTimeout(1800);
 await phone.locator('.notif-button').click();await phone.waitForTimeout(600);
 await phone.screenshot({path:'artifacts/ws/notif-bell-390.png'});
 await phone.close();
 console.log('notification checks passed');
}finally{
 await browser?.close();vite?.kill();server.kill();
}
