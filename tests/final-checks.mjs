import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
const seedBye=`(()=>{
 const rows=[...document.querySelectorAll('.draw-seed-row')];
 const labels=rows.map(r=>{const s=r.querySelector('span');const rect=s?s.getBoundingClientRect():null;return {text:s?s.textContent.replace(/\\s+/g,' ').trim():null,w:rect?Math.round(rect.width):0,h:rect?Math.round(rect.height):0}});
 const byes=[...document.querySelectorAll('.draw-bye')].map(e=>{const r=e.getBoundingClientRect();const small=e.querySelector('small');return {text:e.textContent.replace(/\\s+/g,' ').trim().slice(0,60),h:Math.round(r.height),overflows:e.scrollWidth>e.clientWidth+1,small:small?small.textContent.trim():null}});
 return {seedRows:rows.length,seedLabels:labels.slice(0,3),zeroWidthLabels:labels.filter(l=>l.w===0).length,byes}})()`;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1500);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 for(const w of [390,768,900]){
  await p.setViewportSize({width:w,height:900});
  await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(1800);
  await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await p.waitForTimeout(1400);
  console.log('W'+w,JSON.stringify(await p.evaluate(seedBye)));
 }
 const pub=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).map(x=>({id:x.id,name:x.name,slug:x.public_slug||x.slug,status:x.status}))});
 console.log('PUBLICLINKS',JSON.stringify(pub.slice(0,3)));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
