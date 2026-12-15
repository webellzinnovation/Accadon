import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();const p=await ctx.newPage();await p.setViewportSize({width:1280,height:900});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/academy/assessments');await p.waitForTimeout(1800);
 console.log(JSON.stringify(await p.evaluate(()=>{
  const q=s=>{const e=document.querySelector(s);if(!e)return null;const c=getComputedStyle(e);return {r:c.borderRadius,h:Math.round(e.getBoundingClientRect().height),w:Math.round(e.getBoundingClientRect().width)}};
  const root=getComputedStyle(document.documentElement);
  return {rmRadius:root.getPropertyValue('--rm-radius'),rmPill:root.getPropertyValue('--rm-pill'),daily:q('.ap-actions .button.primary'),sec:q('.ap-actions .live-secondary'),row:q('.ap-row-actions .live-secondary'),fig:q('.ap-figures article')};
 })));
}finally{await b?.close();v?.kill();server.kill()}
