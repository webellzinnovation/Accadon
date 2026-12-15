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
 const ctx=await b.newContext();
 const p=await ctx.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 const call=async(path,method='GET',body)=>await p.evaluate(async([path,method,body])=>{const r=await fetch('/api/live'+path,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return {status:r.status,body:await r.json().catch(()=>null)}},[path,method,body]);
 const me=await call('/me').catch(()=>null);
 console.log('me',JSON.stringify(me).slice(0,300));
 const meRow=await call('/me');
 const created=await call('/tournaments','POST',{academy_id:meRow.body.academy?.id,name:'Draw probe '+Date.now(),sport:'tennis',format:'single_elimination',status:'published',venue:'Probe Court',starts_on:'2026-12-20',entry_fee_paise:0,entry_scope:'club',});
 console.log('create',created.status,JSON.stringify(created.body).slice(0,200));
 const tid=created.body?.id;
 const list=(await call('/tournaments')).body.tournaments.find(t=>t.id===tid);
 console.log('row',JSON.stringify({id:list?.id,academy_id:list?.academy_id,owner_id:list?.owner_id,status:list?.status}).slice(0,240));
 const draw=await call('/tournaments/'+tid+'/draw','POST',{});
 console.log('draw',draw.status,JSON.stringify(draw.body).slice(0,300));
 const read=await call('/tournaments/'+tid+'/draw');
 console.log('read',read.status,JSON.stringify(read.body).slice(0,400));
}finally{await b?.close();v?.kill();server.kill()}
