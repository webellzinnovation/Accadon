/* The workspace side of the contrast floor: off-palette colours and 4.5:1
   failures per page, with the worst pair named. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {MEASURE} from './contrast-walker.mjs';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;

async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const mk=async(role,width)=>{const c=await b.newContext({viewport:{width,height:844}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
  await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1800);return p};
 const admin=await mk('academy_admin',390);
 const t=await admin.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await admin.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 const pages=[['app','/app'],['players','/academy/players'],['subscriptions','/academy/subscriptions'],['assessments','/academy/assessments'],['account','/academy/account']];
 for(const [name,path] of pages){
  await admin.goto('http://127.0.0.1:5173'+path);await admin.waitForTimeout(1800);
  console.log('WS 390 '+name,JSON.stringify(await admin.evaluate(MEASURE)));
 }
 await admin.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await admin.waitForTimeout(2000);
 await admin.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await admin.waitForTimeout(1800);
 console.log('WS 390 event-schedule',JSON.stringify(await admin.evaluate(MEASURE)));
 await admin.setViewportSize({width:768,height:1024});await admin.waitForTimeout(800);
 console.log('WS 768 event-schedule',JSON.stringify(await admin.evaluate(MEASURE)));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,160))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
