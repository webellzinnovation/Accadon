import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const ready=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('to')),90000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let b,v;
const probe=async p=>p.evaluate(()=>{
 const root=document.querySelector('.tb-shell')||document.querySelector('.live-shell')||document.body;
 const cs=root?getComputedStyle(root):{display:'?',gridTemplateColumns:'?'};
 const side=document.querySelector('.live-sidebar');
 return {design:document.documentElement.dataset.design,rootClass:String(root.className),
  display:cs.display,cols:cs.gridTemplateColumns,side:side?getComputedStyle(side).display:'none',
  tiles:document.querySelectorAll('.ap-figures article').length,
  cards:document.querySelectorAll('.live-record').length,
  h1:(document.querySelector('h1')?.textContent||'').slice(0,40),
  url:location.pathname+location.hash,
  text:(document.body.innerText||'').slice(0,80).replace(/\n/g,'|')};});
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await ready(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await sleep(200)}}
 const res={};
 for(const w of [1280,390]){
  const c=await b.newContext({viewport:{width:w,height:844},hasTouch:w<600,isMobile:w<600});const p=await c.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
  await p.goto('http://127.0.0.1:5173/app');await sleep(400);
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'synthetic-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/superadmin');await sleep(3200);
  res['kit'+w]=await probe(p);
  if(w===390)await p.screenshot({path:'/downloads/scope-kit-390.png'});
  await p.goto('http://127.0.0.1:5173/app');await sleep(300);
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'free-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/app');await sleep(3200);
  res['legacy'+w]=await probe(p);
  if(w===390)await p.screenshot({path:'/downloads/scope-legacy-390.png'});
  res['errs'+w]=errs.slice(0,2);
  await c.close();
 }
 console.log('SCOPE '+JSON.stringify(res));
}catch(e){console.error('FAILED',String(e).slice(0,180))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
