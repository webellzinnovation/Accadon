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
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().await?.();await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/academy/account');await p.waitForTimeout(1600);
 console.log(await p.evaluate(()=>{
  const el=document.querySelector('.ap-acct-form input');
  const hits=[];
  for(const ss of document.styleSheets){let rules;try{rules=ss.cssRules}catch{continue}
   for(const r of rules){if(!r.selectorText)continue;
    if(!/input/.test(r.selectorText))continue;
    if(!/border-radius/.test(r.cssText))continue;
    try{if(el.matches(r.selectorText))hits.push(r.selectorText.slice(0,90)+' -> '+(r.style.getPropertyValue('border-radius')||'')+(r.style.getPropertyPriority('border-radius')?' !important':''))}catch{}
   }}
  return JSON.stringify({cls:el.className,radius:getComputedStyle(el).borderTopLeftRadius,hits:hits.slice(-6)});
 }));
}finally{await b?.close();v?.kill();server.kill()}
