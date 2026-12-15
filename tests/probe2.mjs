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
 console.log(JSON.stringify(await p.evaluate(()=>{
  const d=e=>{if(!e)return null;const b=e.getBoundingClientRect(),c=getComputedStyle(e);
   return {tag:e.tagName,cls:String(e.className).slice(0,40),x:Math.round(b.x),right:Math.round(b.right),h:Math.round(b.height),r:c.borderRadius,bw:c.borderTopWidth,bc:c.borderTopColor,sh:c.boxShadow,bg:c.backgroundColor,ff:c.fontFamily.slice(0,30)};};
  const row=document.querySelector('.ap-search');
  return {row:d(row),kids:[...row.children].map(d),input:d(row.querySelector('input')),tileSmall:d(document.querySelector('.ap-tile small'))};
 }),null,1));
}finally{await b?.close();v?.kill();server.kill()}
