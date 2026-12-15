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
 const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2200);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Round Robin')});
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2400);
 await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Participants/}).first().click();await p.waitForTimeout(1800);
 // put the old table behaviour back, only for this shot
 await p.addStyleTag({content:`
  .tour-page-table{overflow-x:auto!important}
  .tour-page-table table{table-layout:auto!important;width:auto!important}
  .tour-page-table table.is-stacked,.tour-page-table table.is-stacked tbody{display:table!important;width:auto!important}
  .tour-page-table table.is-stacked thead{display:table-header-group!important}
  .tour-page-table table.is-stacked tr{display:table-row!important;border:0!important;padding:0!important}
  .tour-page-table table.is-stacked th,.tour-page-table table.is-stacked td{display:table-cell!important;white-space:nowrap!important;font-size:14px!important;padding:12px 10px!important}
  .tour-page-table table.is-stacked td::before{content:none!important}`});
 await p.waitForTimeout(400);
 const m=await p.evaluate(()=>{const tb=document.querySelector('.tour-page-table');return {sw:tb.scrollWidth,cw:tb.clientWidth,cells:[...document.querySelectorAll('.tour-page-table tbody tr:first-child th,.tour-page-table tbody tr:first-child td')].map(c=>Math.round(c.getBoundingClientRect().right))}});
 console.log('BEFORE-SHOT MEASURE',JSON.stringify(m));
 await p.locator('.tour-page-table').scrollIntoViewIfNeeded();
 await p.screenshot({path:'artifacts/ws/part-before-real-390.png'});
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,160))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
