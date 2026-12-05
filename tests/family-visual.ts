import {chromium} from 'playwright';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{env:{...process.env,FIXTURE_HISTORY:'1'},stdio:['ignore','pipe','inherit']});const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});let browser;
try{await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Fixture timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(timer);resolve()}})});await mkdir('artifacts',{recursive:true});browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 for(const[label,width]of[['1440',1440],['390',390]]as const){const p=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});const errors:string[]=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('http://127.0.0.1:5173/live-preview');
  await p.getByLabel('Email',{exact:true}).fill('history-family@example.test');await p.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');await p.getByRole('button',{name:'Sign in ↗'}).click();
  await p.locator('.live-role').waitFor();
  const nav=async(name:string)=>p.getByRole('navigation',{name:'Live workspace'}).getByRole('button',{name}).click();
  // the family sees the open event, picks the linked child and enters
  const card=p.locator('.live-record').filter({has:p.getByRole('heading',{name:'Summer Sprint',exact:true})});await card.waitFor();
  await p.screenshot({path:`artifacts/family-tournaments-${label}.png`,fullPage:true});
  const enterBtn=card.getByRole('button',{name:'Enter child ↗'});
  if(await enterBtn.count()){await enterBtn.click();await p.getByRole('status').filter({hasText:'Registration submitted'}).waitFor();}
  else await card.locator('.ui-chip').filter({hasText:'Entry:'}).waitFor();
  // the entries tab names the participating child
  await nav('Family participation');await p.locator('.live-record').filter({hasText:'Aarav Kumar'}).first().waitFor();await p.screenshot({path:`artifacts/family-entries-${label}.png`,fullPage:true});
  // one unified activity view: academies, tournament history with outcomes and matches, training
  await nav('My activity');await p.getByRole('heading',{name:'Aarav Kumar',exact:true}).waitFor();
  await p.locator('.live-record').filter({hasText:'Winter League'}).first().waitFor();
  await p.locator('.parent-match-row').first().waitFor();
  await p.getByRole('heading',{name:'U-13 Badminton',exact:true}).first().waitFor();
  await p.screenshot({path:`artifacts/family-activity-${label}.png`,fullPage:true});
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),label+' page overflow');for(const el of await p.locator('.live-shell *').all())assert(await el.evaluate(e=>e.scrollWidth<=e.clientWidth+1),label+' internal overflow: '+await el.getAttribute('class'));assert.equal(errors.length,0);await p.close();
 }
 console.log('PASS: family login enters a linked child into an open event, sees the child named on the entry, and gets one unified activity view (academies, tournament history with match outcomes, training) at 1440/390. Synthetic test database only.');
}finally{await browser?.close();server.kill();vite.kill()}
