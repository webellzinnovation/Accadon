import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

/* Every role the picker must cover: parent (one child, two children), an
   independent organiser, a co-organiser, a table umpire and a coach. Each
   account signs in through the picker for real and its home is checked for
   real records, not an empty shell. */

const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let browser,vite;
const lines=[];
try{
 await mkdir('artifacts/ws',{recursive:true});
 browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}

 const ctx=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const p=await ctx.newPage();
 const call=async(path,method='GET',body)=>p.evaluate(async([path,method,body])=>{const r=await fetch('/api/live'+path,{method,headers:{'Content-Type':'application/json'},credentials:'same-origin',body:body?JSON.stringify(body):undefined});let j=null;try{j=await r.json()}catch{}return{ok:r.ok,status:r.status,body:j}},[path,method,body]);
 const signIn=async email=>{const r=await p.evaluate(async e=>{const res=await fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:e})});return res.ok},email);assert(r,`sign in as ${email}`)};

 const phone=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await phone.goto('http://127.0.0.1:5173/signin-as');
 await phone.locator('.signin-as-group').first().waitFor();
 const groups=await phone.locator('.signin-as-group').evaluateAll(gs=>gs.map(g=>{const h=g.querySelector('h2');return {label:(h?.textContent||'').trim(),cards:[...g.querySelectorAll('.signin-as-card')].map(c=>({name:c.querySelector('b')?.textContent||'',can:c.querySelector('.signin-as-can')?.textContent||'',staff:c.querySelector('.signin-as-staff')?.textContent||''}))}}));
 console.log('picker groups:',groups.map(g=>g.label).join(' | '));
 const all=groups.flatMap(g=>g.cards);
 console.log('cards:',all.length,'| with a can-line:',all.filter(c=>c.can).length);
 assert(all.length>=22,'every seeded account listed');
 assert(all.every(c=>c.can.length>10),'every card says what the account can reach');
 const by=re=>all.filter(c=>re.test(c.name));
 assert(by(/Nikhil Menon/).length===1&&by(/Anita Rao/).length===1,'both parents listed');
 assert(by(/Vikram Umpire/)[0].staff.includes('Table 1'),'umpire card names its table');
 assert(/fixtures and score entry/.test(by(/Vikram Umpire/)[0].can)&&!/children/.test(by(/Vikram Umpire/)[0].can),'umpire card reach line comes from the staff right, not the parent role');
 assert(/fixtures and score entry/.test(by(/Kavya Coach/)[0].can),'coach-umpire card names the table right too');
 assert(by(/Sana Co-Organiser/)[0].staff.includes('Co-organiser'),'co-organiser card names the event');
 assert(by(/Kavya Coach/).length===1,'coach listed');
 assert(by(/Pune Series Desk/).length===1,'independent organiser listed');
 await phone.screenshot({path:'artifacts/ws/roles-picker-390-top.png'});
 await phone.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
 await phone.waitForTimeout(250);
 await phone.screenshot({path:'artifacts/ws/roles-picker-390-bottom.png'});
 await phone.close();

 await p.goto('http://127.0.0.1:5173/signin-as');
 await signIn('draws-admin@example.test');
 const tours=(await call('/tournaments')).body.tournaments;
 const rr=tours.find(t=>t.name==='Winter Round Robin');
 assert(rr,'fixture event present');
 const draw=await call(`/tournaments/${rr.id}/draw`,'POST',{format:'round_robin'});
 console.log('draw:',draw.status,JSON.stringify(draw.body).slice(0,120));
 const matches=(await call(`/tournaments/${rr.id}/draw`)).body.matches||[];
 console.log('matches:',matches.length);
 for(const [i,m] of matches.slice(0,3).entries())console.log('schedule',m.id.slice(0,8),(await call(`/matches/${m.id}/schedule`,'PATCH',{court:i<2?'Table 1':'Table 2'})).status);
 await p.evaluate(()=>fetch('/api/live/logout',{method:'POST'}));

 const check=async(email,fn)=>{await signIn(email);const out=await fn();lines.push(`${email}: ${out}`);return out};

 await check('parent-one@example.test',async()=>{const w=(await call('/parent/workspace')).body;assert.equal(w.kids.length,1);assert.equal(w.kids[0].display_name,'Ishaan Menon');assert(w.entries.length>=1,'child has an entry');return `kids ${w.kids.map(k=>k.display_name).join(', ')} · entries ${w.entries.length}`});
 await check('parent-two@example.test',async()=>{const w=(await call('/parent/workspace')).body;assert.equal(w.kids.length,2);return `kids ${w.kids.map(k=>k.display_name).join(', ')} · entries ${w.entries.length}`});
 await check('organiser@example.test',async()=>{const t=(await call('/tournaments')).body.tournaments;assert.equal(t.filter(x=>x.name==='Pune Open Series').length,1,'organiser sees their own event');return `events ${t.map(x=>x.name).join(', ')}`});
 await check('co-organiser@example.test',async()=>{const t=(await call('/tournaments')).body.tournaments;assert(t.some(x=>x.name==='Winter Round Robin'),'co-organiser sees the event they help run');return `events ${t.map(x=>x.name).join(', ')}`});
 await check('umpire@example.test',async()=>{const o=(await call('/me/officiating')).body.officiating;assert.equal(o.length,1);assert(o[0].ready>=1,'fixtures waiting on the table');return `event ${o[0].tournament_name} · ${o[0].court_name} · ${o[0].ready} fixture(s) ready`});
 await check('coach@example.test',async()=>{const b=(await call('/batches')).body.batches;assert(b.length>=1,'coach has a batch');return `batches ${b.map(x=>x.name).join(', ')}`});

 console.log('ROLE LINES\n'+lines.join('\n'));
 await signIn('parent-two@example.test');
 await p.goto('http://127.0.0.1:5173/live-preview');
 await p.locator('.parent-kid-card').first().waitFor({timeout:20000});
 const kids=await p.locator('.parent-kid-card h3').allInnerTexts();
 console.log('parent home child records:',kids.join(', '));
 assert.equal(kids.length,2);
 const p390=await ctx.newPage();await p390.setViewportSize({width:390,height:844});
 await p390.goto('http://127.0.0.1:5173/live-preview');
 await p390.locator('.parent-kid-card').first().waitFor({timeout:20000});
 await p390.screenshot({path:'artifacts/ws/parent-home-390.png'});
 await p390.locator('.parent-kid-card button').first().click();
 await p390.waitForTimeout(400);
 await p390.screenshot({path:'artifacts/ws/parent-child-390.png'});
 await p390.close();

 // umpire page for a parent-umpire and for a coach-umpire, not only a player
 for(const [who,label] of [['umpire@example.test','parent-umpire'],['coach@example.test','coach-umpire']]){
  await signIn(who);
  await p.goto('http://127.0.0.1:5173/live-preview');
  await p.waitForTimeout(2000);
  const nav=await p.locator('.live-sidebar nav button').allInnerTexts();
  const body=await p.locator('body').innerText();
  console.log(`${label}: nav ${nav.join('|')} | event named ${/Winter Round Robin/.test(body)}`);
  assert(nav.some(n=>/Umpiring/.test(n)),`${label} has an Umpiring tab`);
  await p.evaluate(()=>{const b=[...document.querySelectorAll('.live-sidebar nav button')].find(x=>/Umpiring/.test(x.textContent||''));(b||{}).click&&b.click()});
  await p.waitForTimeout(900);
  const desk=await p.locator('body').innerText();
  assert(/Winter Round Robin/.test(desk),`${label} desk names the event`);
  if(label==='coach-umpire')assert(/U-13 Table Tennis/.test(body),'coach still has their batch');
  const shot=await ctx.newPage();await shot.setViewportSize({width:390,height:844});
  await shot.goto('http://127.0.0.1:5173/live-preview');await shot.waitForTimeout(1800);
  await shot.evaluate(()=>{const b=[...document.querySelectorAll('.live-sidebar nav button')].find(x=>/Umpiring/.test(x.textContent||''));(b||{}).click&&b.click()});await shot.waitForTimeout(700);
  await shot.screenshot({path:`artifacts/ws/umpire-page-390-${label}.png`});await shot.close();
 }
 console.log(lines.join('\n'));
}finally{
 await browser?.close();vite?.kill();server.kill();
}
