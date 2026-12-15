import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

/* The umpire desk end to end: a player account assigned to one table opens
   their own workspace, sees only the fixtures ready at that table, scores one,
   and the desk empties. Then the tournament shows the result. */

const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
const API='http://127.0.0.1:5173/api/live';const H={Origin:'http://127.0.0.1:5173'};
let browser;
const signIn=async(page,email,path='/live-preview')=>{
 await page.goto('http://127.0.0.1:5173'+path);
 await page.getByLabel('Email',{exact:true}).fill(email);
 await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
 await page.getByRole('button',{name:/Sign in/}).click();
 await page.locator('.live-role').waitFor();
};
try{
 await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),60000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 await mkdir('artifacts/ws',{recursive:true});
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});

 // setup as the organiser
 const admin=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 await signIn(admin,'draws-admin@example.test','/partner');
 const list=await (await admin.context().request.get(API+'/tournaments')).json();
 const rr=list.tournaments.find(t=>t.name==='Winter Round Robin');
 await admin.context().request.post(`${API}/tournaments/${rr.id}/draw`,{headers:H,data:{}});
 await admin.context().request.post(`${API}/tournaments/${rr.id}/venues`,{headers:H,data:{name:'Hall A',address:'Pune'}});
 let venues=await (await admin.context().request.get(`${API}/tournaments/${rr.id}/venues`)).json();
 for(const n of ['Table 1','Table 2'])await admin.context().request.post(`${API}/venues/${venues.venues[0].id}/courts`,{headers:H,data:{name:n,kind:'table'}});
 venues=await (await admin.context().request.get(`${API}/tournaments/${rr.id}/venues`)).json();
 const table1=venues.venues[0].courts.find(c=>c.name==='Table 1');
 const draw=await (await admin.context().request.get(`${API}/tournaments/${rr.id}/draw`)).json();
 const playable=draw.matches.filter(m=>m.player_a&&m.player_b&&m.status==='scheduled').slice(0,2);
 await admin.context().request.patch(`${API}/matches/${playable[0].id}/schedule`,{headers:H,data:{court:'Table 1'}});
 await admin.context().request.patch(`${API}/matches/${playable[1].id}/schedule`,{headers:H,data:{court:'Table 2'}});
 const assign=await admin.context().request.post(`${API}/tournaments/${rr.id}/staff`,{headers:H,data:{email:'draws-p1@example.test',role:'umpire',court_id:table1.id}});
 assert.equal(assign.status(),201,'umpire assigned');

 // the umpire's own account
 const ump=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const errors=[];ump.on('pageerror',e=>errors.push(e.message));
 await signIn(ump,'draws-p1@example.test');
 const tab=ump.getByRole('button',{name:'Officiating',exact:true});
 await tab.waitFor();
 await tab.click();
 await ump.locator('.off-desk').waitFor();
 const listed=await ump.locator('.off-fixtures li').count();
 assert.equal(listed,1,'only the fixture at the umpire table is listed');
 const before=await ump.locator('.off-event-head .ui-chip').innerText();
 assert.match(before,/1 ready to score/);
 await ump.screenshot({path:'artifacts/ws/umpire-desk.png',fullPage:true});

 await ump.getByRole('button',{name:'Enter score'}).click();
 await ump.getByLabel(`Set 1 ${playable[0].player_a_name}`).fill('11');
 await ump.getByLabel(`Set 1 ${playable[0].player_b_name}`).fill('6');
 await ump.getByLabel(`Set 2 ${playable[0].player_a_name}`).fill('11');
 await ump.getByLabel(`Set 2 ${playable[0].player_b_name}`).fill('8');
 await ump.getByRole('button',{name:'Record result'}).click();
 await ump.waitForTimeout(1200);
 const after=await ump.locator('.off-event-head .ui-chip').innerText();
 assert.match(after,/Nothing waiting/,'the desk empties once the fixture is scored');
 assert.equal(await ump.locator('.off-fixtures li').count(),0);
 await ump.screenshot({path:'artifacts/ws/umpire-desk-empty.png',fullPage:true});

 // reload: the result survived and the desk is still empty
 await ump.reload();
 await ump.getByRole('button',{name:'Officiating',exact:true}).click();
 await ump.locator('.off-desk').waitFor();
 assert.match(await ump.locator('.off-event-head .ui-chip').innerText(),/Nothing waiting/,'still empty after reload');

 // the tournament shows the result
 const scored=await (await admin.context().request.get(`${API}/tournaments/${rr.id}/draw`)).json();
 const done=scored.matches.find(m=>m.id===playable[0].id);
 assert.equal(done.status,'completed','the match is completed');
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS: umpire sees only their table, one ready fixture; scored it from the desk; desk emptied; empty state survived a reload; tournament match is completed.');
}finally{await browser?.close();server.kill();vite.kill()}
