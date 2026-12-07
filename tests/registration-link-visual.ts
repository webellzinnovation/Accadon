// TEST-ONLY: A4 public registration link. The public page shows a Register
// CTA; the link carries ?register=<id> into the app; after sign-in and role
// choice the register dialog opens on its own and the entry is submitted.
import {chromium} from 'playwright';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});let browser;
try{await mkdir('artifacts/reglink',{recursive:true});browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const width of [1440,390]){
 const server=spawn('node',['--import','tsx','tests/bracket-fixture-server.ts'],{stdio:['ignore','pipe','inherit']});
 await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Fixture timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(timer);resolve()}})});
 let tid='';
 try{
  // create a published, open tournament with categories as the admin
  const login=await fetch('http://127.0.0.1:3001/api/live/login',{method:'POST',headers:{'Content-Type':'application/json','Origin':'http://127.0.0.1:5173'},body:JSON.stringify({email:'bracket-admin@example.test',password:'Browser-test-only-password',portal:'partner'})});
  assert.equal(login.status,200,'admin login');const cookie=(login.headers.get('set-cookie')||'').split(';')[0];
  const me=await (await fetch('http://127.0.0.1:3001/api/live/me',{headers:{'Cookie':cookie}})).json();
  const mk=await fetch('http://127.0.0.1:3001/api/live/tournaments',{method:'POST',headers:{'Content-Type':'application/json','Origin':'http://127.0.0.1:5173','Cookie':cookie},body:JSON.stringify({name:'Monsoon Open',sport:'badminton',format:'single_elimination',status:'published',venue:'City Hall',academy_id:me.academy.id,starts_on:'2026-12-20',ends_on:'2026-12-21',registration_opens:'2026-12-01',registration_closes:'2026-12-18',categories:[{kind:'open',label:'Open Singles'},{kind:'age',label:'Under 15 Girls',max_age:14,gender:'female',fee_paise:30000,max_entries:16}]})});
  assert.equal(mk.status,201,'tournament created: '+await mk.clone().text());tid=(await mk.json()).id;
  const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  // 1. public page shows the Register CTA
  await page.goto('http://127.0.0.1:5173/#/t/'+tid);
  await page.locator('.pub-t-cats').waitFor();
  const cta=page.getByRole('link',{name:/Register now/});
  await cta.waitFor();
  await page.screenshot({path:`artifacts/reglink/public-${width}.png`,fullPage:true});
  // 2. CTA carries the register param into the app
  await cta.click();
  await page.getByLabel('Email',{exact:true}).waitFor();
  assert(page.url().includes('register='+tid),'register param carried: '+page.url());
  // 3. sign in, pick Player, dialog opens on its own
  await page.getByLabel('Email',{exact:true}).fill('pending-parent@example.test');
  await page.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
  await page.getByRole('button',{name:'Sign in ↗',exact:true}).click();
  await page.getByRole('button',{name:/^Player Enter tournaments/}).click();

  await page.getByText('Register - Monsoon Open').waitFor({timeout:20000});
  await page.screenshot({path:`artifacts/reglink/dialog-${width}.png`});
  // 4. submit the entry
  await page.getByRole('button',{name:'Register',exact:true}).click();
  await page.getByText(/Registration submitted|Entry recorded/).waitFor({timeout:20000});
  assert.deepEqual(errors,[]);
  await page.close();
  // parent path: fresh account, add a kid, deep link opens the category dialog in the parent workspace
  const pp=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});const perrs:string[]=[];pp.on('pageerror',e=>{perrs.push(e.message);console.log('PERR:',e.message.slice(0,300))});
  await pp.goto('http://127.0.0.1:5173/#/app');
  await pp.getByRole('button',{name:'New parent or player? Create an account'}).click();
  await pp.getByLabel('Your name').fill('Link Parent');
  await pp.getByLabel('Email',{exact:true}).fill('link-parent@example.test');
  await pp.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
  await pp.getByLabel(/I agree to create my account/).check();
  await pp.getByRole('button',{name:'Create account ↗'}).click();
  await pp.getByLabel('Email',{exact:true}).waitFor();
  await pp.getByLabel('Email',{exact:true}).fill('link-parent@example.test');
  await pp.getByLabel('Password',{exact:true}).fill('Browser-test-only-password');
  await pp.getByRole('button',{name:'Sign in ↗',exact:true}).click();
  await pp.getByRole('button',{name:'My kids',exact:true}).waitFor({timeout:20000});
  await pp.getByRole('button',{name:'My kids',exact:true}).click();
  await pp.getByRole('button',{name:'+ Add a kid'}).click();
  await pp.getByLabel('Child name').fill('Asha');
  await pp.getByLabel('Date of birth').fill('2016-05-04');
  await pp.locator('.parent-sport-picker input[type=checkbox]').first().check();
  await pp.locator('.live-checkbox input[type=checkbox]').check();
  await pp.getByRole('button',{name:'Save child profile'}).click();
  await pp.getByText('Child profile saved.').waitFor({timeout:20000});
  await pp.goto('http://127.0.0.1:5173/#/app?register='+tid);
  try{await pp.getByText('Register - Monsoon Open').waitFor({timeout:20000})}catch(e){await pp.screenshot({path:`artifacts/reglink/pfail-${width}.png`});console.log('PARENT FAIL URL:',pp.url());throw e}
  await pp.screenshot({path:`artifacts/reglink/parent-dialog-${width}.png`});
  await pp.getByRole('button',{name:'Register',exact:true}).click();
  await pp.getByText(/Entry submitted/).waitFor({timeout:20000});
  assert.deepEqual(perrs,[]);
  await pp.close();
  console.log('PASS registration link',width)}finally{server.kill();await new Promise(r=>setTimeout(r,500))}}
}finally{await browser?.close();vite.kill()}
process.exit(0);
