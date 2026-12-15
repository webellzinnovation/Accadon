import {chromium} from 'playwright';import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
const vite=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
await waitReady(server);for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
p.on('pageerror',e=>console.log('PAGEERROR',e.message));
p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,200))});
await p.goto('http://127.0.0.1:5173/signin-as');
await p.locator('.signin-as-group').first().waitFor();
await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'umpire@example.test'})}));
console.log('officiating:',JSON.stringify((await p.evaluate(async()=>{const r=await fetch('/api/live/me/officiating');return r.json()})).officiating?.map(o=>o.tournament_name+'/'+o.court_name+'/'+o.ready)));
await p.goto('http://127.0.0.1:5173/live-preview');
await p.waitForTimeout(2500);
const t=await p.locator('body').innerText();
console.log('has Umpiring:',/Umpiring/.test(t),'| nav:',(await p.locator('.live-sidebar nav button').allInnerTexts()).join('|'));
console.log(t.slice(0,300).replace(/\n+/g,' / '));
await b.close();vite.kill();server.kill();
