/* Text-vs-container overflow check for every row type, not just the figure cards.
   For each row it measures the rendered text with a Range and compares its right
   edge against the row's content box. Anything within 4px of that edge, or past
   it, is a clip that has not shown as an ellipsis yet. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
const ROWS='.ap-list li, .ap-row, .ap-tile, .ap-panel, .dx-acc-row, .ap-acct-card, .ap-sync, .ap-pkg, .ap-assess, .ap-sub, .ap-sheet li, .cr-sheet li, article, tr, li';
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();const p=await ctx.newPage();await p.setViewportSize({width:390,height:844});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 for(const page of ['academy/players','academy/subscriptions','academy/assessments','academy/account','academy/dashboard']){
  await p.goto('http://127.0.0.1:5173/'+page);await p.waitForTimeout(1800);
  const out=await p.evaluate(()=>{
   // every text leaf, measured against the nearest ancestor that can clip it
   const flags=[];let checked=0;
   for(const el of document.querySelectorAll('body *')){
    if(el.children.length)continue;
    const t=(el.textContent||'').trim();if(!t)continue;
    const st=getComputedStyle(el);if(st.display==='none'||st.visibility==='hidden')continue;
    let par=el.parentElement,clipper=null;
    while(par&&par!==document.body){const pcs=getComputedStyle(par);if(pcs.overflowX!=='visible'||pcs.overflowY!=='visible'){clipper=par;break}par=par.parentElement}
    if(!clipper)continue;checked++;
    const cs=getComputedStyle(clipper),box=clipper.getBoundingClientRect();
    const contentRight=box.right-parseFloat(cs.paddingRight),contentLeft=box.left+parseFloat(cs.paddingLeft);
    const rg=document.createRange();rg.selectNodeContents(el);const r=rg.getBoundingClientRect();if(!r.width)continue;
    const slack=contentRight-r.right;
    if(slack<4||r.left<contentLeft-1)flags.push({clip:String(clipper.className||clipper.tagName).slice(0,26),text:t.slice(0,40),slack:Math.round(slack*10)/10});
   }
   return {checked,flags:flags.slice(0,12),count:flags.length};
  });
  console.log(page,'text-leaves',out.checked,'flagged',out.count,JSON.stringify(out.flags).slice(0,600));
 }
}finally{await b?.close();v?.kill();server.kill()}
