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
 const p=await (await b.newContext()).newPage();await p.setViewportSize({width:1280,height:900});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(2200);
 const out=await p.evaluate(()=>{
  const el=document.querySelector('.ap-search input');
  const chain=[];let n=el;while(n&&chain.length<5){const b=n.getBoundingClientRect();chain.push({tag:n.tagName,cls:String(n.className).slice(0,60),x:Math.round(b.x),right:Math.round(b.right)});n=n.parentElement}
  const hits=[];
  for(const sh of document.styleSheets){let rules;try{rules=sh.cssRules}catch{continue}
   for(const r of rules){if(!r.selectorText||!r.style)continue;const s=r.style;
    let m=false;try{m=el.matches(r.selectorText)}catch{}
    if(!m)continue;
    const txt=(s.getPropertyValue('border-radius')+'|'+s.getPropertyValue('border')+'|'+s.getPropertyValue('padding')).trim();
    if(txt==='||')continue;
    hits.push({sel:r.selectorText.slice(0,110),imp:s.getPropertyPriority('border-radius'),txt});}}
  return {chain,hits};});
 console.log(JSON.stringify(out,null,1).slice(0,4500));
}finally{await b?.close();v?.kill();server.kill()}
