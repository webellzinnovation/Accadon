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
 const seen=[];
 q.on('response',async r=>{const u=r.url();if(u.includes('/api/')&&!seen.some(s=>s.u===u)){try{const j=await r.json();
   if(j&&(j.matches||j.category_draws))seen.push({u:u.replace('http://127.0.0.1:5173',''),status:r.status(),drawn:j.drawn,
    matches:(j.matches||[]).map(m=>({p:m.position,st:m.status,a:m.player_a_name,b:m.player_b_name})),
    cats:(j.category_draws||[]).map(c=>({cat:c.category_id,n:(c.matches||[]).length,st:(c.matches||[]).map(m=>m.status)}))})}catch{}}});
 await q.goto('http://127.0.0.1:5173/t/'+t.id);await q.waitForTimeout(2500);
 console.log('NET',JSON.stringify(seen).slice(0,1100));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
