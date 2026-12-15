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
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1500);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 const anon=await b.newContext({viewport:{width:390,height:844}});const q=await anon.newPage();
 await q.goto('http://127.0.0.1:5173/t/'+t.id);await q.waitForTimeout(2500);
 const sizes=await q.evaluate(()=>{const out=[];
  for(const el of document.querySelectorAll('body *')){const own=Array.from(el.childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
   if(!own)continue;const fs=Math.round(parseFloat(getComputedStyle(el).fontSize)*10)/10;
   if([25,30].includes(fs))out.push({fs,tag:el.tagName,cls:(el.className||'').toString().slice(0,40),t:own.slice(0,18)})}
  return out.slice(0,8)});
 console.log('PUB25',JSON.stringify(sizes));
 /* superconsole overview */
 const s2=await b.newContext({viewport:{width:1280,height:900}});const r2=await s2.newPage();
 await r2.goto('http://127.0.0.1:5173/signin-as');await r2.waitForTimeout(600);
 await r2.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'synthetic-admin@example.test'})}));
 await r2.goto('http://127.0.0.1:5173/app');await r2.waitForTimeout(2500);
 const nav=await r2.evaluate(()=>[...document.querySelectorAll('button,a')].map(e=>e.textContent.trim()).filter(t=>/overview|academ|console|dashboard/i.test(t)).slice(0,8));
 const clicks=[];
 for(const label of ['Overview','Academies']){
  const el=r2.locator('button,a').filter({hasText:new RegExp('^'+label,'i')}).first();
  if(await el.count()){await el.click().catch(()=>{});await r2.waitForTimeout(1600);
   const txt=await r2.evaluate(()=>document.body.textContent.replace(/\s+/g,' '));
   const hits=[...txt.matchAll(/(\d+)\s+(academ(?:y|ies)|accounts?|players?|parents?|staff|tournaments?|organi[sz]ers?|members?|entries|published|live|onboarding)\b/gi)].map(m=>m[0]);
   clicks.push({label,hits:[...new Set(hits)].slice(0,10),bad:/(\d+)\s+(academys|staffs|onboardings)\b/i.test(txt)})}}
 console.log('SUPER',JSON.stringify({nav,clicks}).slice(0,800));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
