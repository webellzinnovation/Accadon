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
 const p=await ctx.newPage();await p.setViewportSize({width:390,height:844});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/academy/account');await p.waitForTimeout(1600);
 const cdp=await ctx.newCDPSession(p);
 await cdp.send('DOM.enable');await cdp.send('CSS.enable');
 const {root}=await cdp.send('DOM.getDocument',{depth:-1});
 const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'.ap-acct-card input'});
 const ms=await cdp.send('CSS.getMatchedStylesForNode',{nodeId});
 const rows=[];
 for(const m of ms.matchedCSSRules||[]){
  const props=(m.rule.style.cssProperties||[]).filter(x=>x.name==='border-radius');
  for(const pr of props) rows.push({sel:(m.rule.selectorList?.text||'').slice(0,110),v:pr.value,imp:pr.important,layer:m.rule.layers?.map(l=>l.text).join('>')||'',origin:m.rule.origin});
 }
 console.log(JSON.stringify({inline:ms.inlineStyle?.cssProperties?.filter(x=>x.name==='border-radius'),rows},null,1));
 }finally{await b?.close();v?.kill();server.kill()}
