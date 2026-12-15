import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const widths=process.argv.slice(2).map(Number);
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();
 for(const width of widths){
  const p=await ctx.newPage();await p.setViewportSize({width,height:900});
  p.on('pageerror',e=>console.log('PAGEERROR',width,e.message.slice(0,160)));
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(2200);
  const bar=p.locator('.tb-bar');
  await p.screenshot({path:`artifacts/ws/bar-${width}.png`,clip:{x:0,y:0,width,height:130}});
  const box=await bar.boundingBox();
  const geo=await p.evaluate(()=>{const b=document.querySelector('.tb-bar');const cs=getComputedStyle(b);const br=b.getBoundingClientRect();
   const kids=[...b.children].flatMap(c=>[c,...c.children]).map(e=>{const r=e.getBoundingClientRect();return {c:e.className,w:Math.round(r.width),l:Math.round(r.left),r:Math.round(r.right)}});
   return {bar:{l:Math.round(br.left),r:Math.round(br.right),w:Math.round(br.width)},padL:cs.paddingLeft,padR:cs.paddingRight,borderL:cs.borderLeftWidth,contentL:Math.round(br.left+parseFloat(cs.borderLeftWidth)+parseFloat(cs.paddingLeft)),contentR:Math.round(br.right-parseFloat(cs.borderRightWidth)-parseFloat(cs.paddingRight)),kids,scrollW:Math.round(b.scrollWidth),clientW:Math.round(b.clientWidth)};});
  console.log('GEO',width,JSON.stringify(geo));
  const kids=await p.locator('.tb-bar > *').evaluateAll(els=>els.map(e=>({cls:e.className,left:Math.round(e.getBoundingClientRect().left),right:Math.round(e.getBoundingClientRect().right),text:(e.textContent||'').trim().slice(0,30)})));
  console.log(width,'bar',JSON.stringify(box),JSON.stringify(kids));
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
