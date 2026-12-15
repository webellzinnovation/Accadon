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
 const c=await b.newContext({viewport:{width:390,height:900}});const p=await c.newPage();
 const roles=await (async()=>{await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  return p.evaluate(()=>[...document.querySelectorAll('.signin-as-card')].map(e=>e.textContent.replace(/\s+/g,' ').trim().slice(0,40)))})();
 console.log('ROLES',JSON.stringify(roles));
 for(const role of ['superadmin','super_admin','platform_admin']){
  const r=await p.evaluate(rl=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:rl})}).then(x=>x.status).catch(()=>0),role);
  if(r!==200)continue;
  await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2000);
  const txt=await p.evaluate(()=>{const m=[...document.querySelectorAll('.live-metrics')].map(e=>e.textContent.replace(/\s+/g,' ').trim().slice(0,220));return {url:location.pathname+m.length,metrics:m.slice(0,2),body:document.body.textContent.replace(/\s+/g,' ').slice(0,200)}});
  console.log('SUPER '+role,JSON.stringify(txt).slice(0,700));break;
 }
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
