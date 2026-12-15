import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1600);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2200);
 await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await p.waitForTimeout(1800);
 const m=await p.evaluate(()=>{const out=[];
  for(const bye of document.querySelectorAll('.draw-bye')){
   const card=bye.closest('.tour-page-card')||bye.parentElement;
   const cr=card.getBoundingClientRect();const cs=getComputedStyle(card);
   const small=bye.querySelector('small');const b=bye.getBoundingClientRect();
   out.push({text:bye.innerText.replace(/\s+/g,' ').slice(0,40),byeRight:Math.round(b.right),cardRight:Math.round(cr.right),padRight:cs.paddingRight,
    labelRight:small?Math.round(small.getBoundingClientRect().right):null,labelText:small?small.innerText.trim():null})}
  return out});
 console.log('BYE',JSON.stringify(m));
 await p.locator('.draw-bye').first().scrollIntoViewIfNeeded();await p.waitForTimeout(300);
 await p.screenshot({path:process.argv[2]||'artifacts/ws/bye-before.png'});
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,160))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
