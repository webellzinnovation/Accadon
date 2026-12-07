// TEST-ONLY: visual check for the login cards with Google sign-in wired in,
// workspace and partner portals, at desktop and mobile widths.
import {chromium} from 'playwright';import {spawn} from 'node:child_process';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});let browser;
try{await mkdir('artifacts/google-auth',{recursive:true});browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
for(const width of [1440,390]){
 const server=spawn('node',['--import','tsx','tests/bracket-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,GOOGLE_CLIENT_ID:'test-client.apps.googleusercontent.com'}});
 await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Fixture timeout')),20000);server.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(timer);resolve()}})});
 try{const page=await browser.newPage({viewport:{width,height:1000},reducedMotion:'reduce'});const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 for(const [name,path] of [['workspace','/#/app'],['partner','/partner']] as const){
  await page.goto('http://127.0.0.1:5173'+path);
  await page.locator('.live-form-card').first().waitFor();
  await page.waitForTimeout(2500);
  const state=await page.evaluate(()=>({button:!!document.querySelector('.google-signin iframe,.google-signin div[role=button]'),fallback:[...document.querySelectorAll('.live-form-card p')].some(p=>p.textContent?.includes('Google sign-in could not be loaded'))}));
  assert(state.button||state.fallback,`${name} @${width}: Google button or its honest fallback must render`);
  console.log(name,width,state.button?'button':'fallback-note');
  await page.locator('.live-form-card').first().screenshot({path:`artifacts/google-auth/${name}-${width}.png`});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${name} @${width}: no horizontal scroll`);
 }
 assert.deepEqual(errors,[]);
 await page.close()}finally{server.kill();await new Promise(r=>setTimeout(r,500))}}
}finally{await browser?.close();vite.kill()}
