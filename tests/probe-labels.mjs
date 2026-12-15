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
 for(const width of [390,768]){
  const p=await ctx.newPage();await p.setViewportSize({width,height:width<500?844:1024});
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/academy/dashboard');await p.waitForTimeout(1800);
  console.log(width,JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('.dx-stats article')].map(a=>{
  const card=a.getBoundingClientRect(),cs=getComputedStyle(a);
  const contentRight=card.right-parseFloat(cs.paddingRight),contentLeft=card.left+parseFloat(cs.paddingLeft);
  const check=(el)=>{if(!el)return null;
   // measure the text itself, not the block box: a block always fills its container
   const rg=document.createRange();rg.selectNodeContents(el);const r=rg.getBoundingClientRect();
   // a text box that ends within 4px of the container's content edge is a clip waiting to show
   return {text:el.textContent.trim(),right:Math.round(r.right*10)/10,contentRight:Math.round(contentRight*10)/10,slack:Math.round((contentRight-r.right)*10)/10,flag:(contentRight-r.right)<4||r.right>contentRight,inside:r.left>=contentLeft-0.5,wrapped:r.height>parseFloat(getComputedStyle(el).fontSize)*1.6};};
  return {cardW:Math.round(card.width),label:check(a.querySelector('small')),note:check(a.querySelector('.dx-stat-note'))};
 }))));
  await p.screenshot({path:`artifacts/ws/r-labels-${width}.png`});
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
