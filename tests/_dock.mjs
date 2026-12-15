import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const p=await (await b.newContext()).newPage();await p.setViewportSize({width:390,height:844});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 for(const page of ['players','dashboard']){
  await p.goto('http://127.0.0.1:5173/academy/'+page);await p.waitForTimeout(1500);
  const before=await p.evaluate(()=>{const d=document.querySelector('.tb-drawer');return {drawer:!!d,expanded:document.querySelector('.rm-dock-centre')?.getAttribute('aria-expanded'),label:document.querySelector('.rm-dock-centre')?.getAttribute('aria-label')}});
  await p.click('.rm-dock-centre');await p.waitForTimeout(400);
  const after=await p.evaluate(()=>{const d=document.querySelector('.tb-drawer');return {drawer:!!d,items:d?[...d.querySelectorAll('button')].map(b=>b.textContent.trim()):[],expanded:document.querySelector('.rm-dock-centre')?.getAttribute('aria-expanded'),href:location.pathname}});
  console.log(page,JSON.stringify({before,after}));
  if(page==='players'){await p.screenshot({path:'artifacts/ws/dock-open-390.png'})}
 }
}finally{await b?.close();v?.kill();server.kill()}
