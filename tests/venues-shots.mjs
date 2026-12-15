import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1'}});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
let browser;
try{
 await new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 await mkdir('artifacts/ws',{recursive:true});
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5173/partner');
 await page.getByLabel('Email',{exact:true}).fill('draws-admin@example.test');
 await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
 await page.getByRole('button',{name:/Sign in/}).click();
 await page.locator('.live-role').waitFor();
 // the academy default: 6 tables
 const meRes=await page.context().request.patch('http://127.0.0.1:5173/api/live/academy/tables',{headers:{Origin:'http://127.0.0.1:5173'},data:{table_count:6}});
 console.log('tables status',meRes.status(),await meRes.text());
 assert.equal(meRes.status(),200);
 const list=await (await page.context().request.get('http://127.0.0.1:5173/api/live/tournaments')).json();
 const rr=list.tournaments.find(t=>t.name==='Winter Round Robin');
 await page.context().request.post(`http://127.0.0.1:5173/api/live/tournaments/${rr.id}/draw`,{headers:{Origin:'http://127.0.0.1:5173'},data:{}});
 await page.locator('.live-record').filter({hasText:'Winter Round Robin'}).first().getByRole('button',{name:/Open tournament/}).click();
 await page.locator('.tour-ws-tabs').waitFor();
 await page.getByRole('tab',{name:/^Settings/}).click();
 await page.locator('.tour-ws-venues').waitFor();
 assert.equal(await page.locator('.tour-ws-tables input').inputValue(),'6','table count inherited from the academy');
 await page.screenshot({path:'artifacts/ws/settings-venues-empty.png',fullPage:true});
 await page.getByLabel('Venue name').fill('Hall A');
 await page.getByLabel('Venue address').fill('Nehru Indoor Stadium, Pune');
 await page.getByRole('button',{name:'Add venue'}).click();
 await page.locator('.tour-ws-venue').waitFor();
 for(const n of ['Table 1','Table 2']){
  await page.getByLabel('New court in Hall A').fill(n);
  await page.getByRole('button',{name:'Add court'}).click();
  await page.waitForTimeout(250);
 }
 await page.waitForTimeout(400);
 const chips=await page.locator('.tour-ws-courts .ui-chip').allInnerTexts();
 assert.deepEqual(chips.map(c=>c.replace('×','').trim()),['Table 1','Table 2'],'both courts listed');
 await page.screenshot({path:'artifacts/ws/settings-venues.png',fullPage:true});
 await page.getByRole('tab',{name:/^Schedule/}).click();
 const options=await page.locator('#tour-ws-courts option').evaluateAll(os=>os.map(o=>o.value));
 assert.deepEqual(options,['Table 1','Table 2'],'schedule offers the courts');
 await page.getByRole('button',{name:'Set time'}).first().click();
 await page.getByLabel('Table or court').fill('Table 2');
 await page.getByRole('button',{name:'Save fixture'}).click();
 await page.waitForTimeout(600);
 const saved=await (await page.context().request.get(`http://127.0.0.1:5173/api/live/tournaments/${(await (await page.context().request.get('http://127.0.0.1:5173/api/live/tournaments')).json()).tournaments.find(t=>t.name==='Winter Round Robin').id}/draw`)).json();
 assert(saved.matches.some(m=>m.court==='Table 2'),'fixture saved with the court name');
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('PASS: academy table count 6 inherited by the event, venue and two courts added through the UI, schedule offers the courts and saves a fixture on Table 2, no page errors.');
}finally{await browser?.close();server.kill();vite.kill()}
