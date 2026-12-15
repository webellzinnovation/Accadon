import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';

/* Platform console: every academy with its plan, student count and status, a new
   academy created with its owner account and plan, and the per-academy switch
   that stops that academy running tournaments. */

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

 await p.goto('http://127.0.0.1:5173/signin-as');
 await signIn('synthetic-admin@example.test');
 const list=await call('/academies');
 const acs=list.body.academies;
 console.log('academies:',acs.map(a=>`${a.name}/${a.plan_name||'no plan'}/${a.students} students/${a.tournaments_enabled?'on':'off'}`).join(' | '));
 assert(acs.every(a=>'students' in a&&'tournaments_enabled' in a),'list carries plan, students and access');

 const created=await call('/academies','POST',{name:'Console Test Academy',city:'Nashik',plan_id:'free',owner_name:'Console Owner',owner_email:'console-owner@example.test',owner_password:'Browser-test-only-password'});
 console.log('create:',created.status,JSON.stringify(created.body));
 assert.equal(created.status,201);
 const fresh=(await call('/academies')).body.academies.find(a=>a.name==='Console Test Academy');
 assert(fresh&&fresh.plan_id==='free','new academy shows its plan');

 // owner signs in through the picker and lands in their own academy
 await p.goto('http://127.0.0.1:5173/signin-as');
 await signIn('console-owner@example.test');
 await p.goto('http://127.0.0.1:5173/partner');
 await p.waitForTimeout(2000);
 const ownerText=await p.locator('body').innerText();
 assert(/Console Test Academy/.test(ownerText),'owner sees their academy');
 console.log('owner home names academy:',/Console Test Academy/.test(ownerText));

 // switch tournaments off, then the owner cannot create one
 await signIn('synthetic-admin@example.test');
 const off=await call(`/console/academies/${fresh.id}/tournaments`,'PATCH',{enabled:false});
 assert.equal(off.status,200);
 await signIn('console-owner@example.test');
 const body={name:'Blocked Open',sport:'table_tennis',format:'single_elimination',status:'draft',venue:'Hall',starts_on:null,entry_scope:'club',academy_id:fresh.id};
 const blocked=await call('/tournaments','POST',body);
 console.log('create while off:',blocked.status,blocked.body?.error);
 assert.equal(blocked.status,422);
 assert(/switched off/.test(blocked.body.error||''),'refusal names the platform switch');

 // back on, and the owner can create
 await signIn('synthetic-admin@example.test');
 assert.equal((await call(`/console/academies/${fresh.id}/tournaments`,'PATCH',{enabled:true})).status,200);
 await signIn('console-owner@example.test');
 const allowed=await call('/tournaments','POST',{...body,name:'Allowed Open'});
 console.log('create while on:',allowed.status);
 assert.equal(allowed.status,201);

 // screenshots at 390 of the console
 await signIn('synthetic-admin@example.test');
 const phone=await ctx.newPage();await phone.setViewportSize({width:390,height:844});
 await phone.goto('http://127.0.0.1:5173/superadmin');await phone.waitForTimeout(1800);
 await phone.evaluate(()=>{const b=[...document.querySelectorAll('.live-sidebar nav button')].find(x=>/Academies/.test(x.textContent||''));if(b)b.click()});
 await phone.waitForTimeout(1200);
 await phone.screenshot({path:'artifacts/ws/console-academies-390.png'});
 await phone.evaluate(()=>window.scrollTo(0,900));await phone.waitForTimeout(300);
 await phone.screenshot({path:'artifacts/ws/console-academies-390-scrolled.png'});
 await phone.close();
 console.log('console checks passed');
}finally{
 await browser?.close();vite?.kill();server.kill();
}
