/* The participants table at 390: does anything scroll sideways or get cut, and
   does the clip check see it. Draw generation waits on real conditions. */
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
 const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2200);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Round Robin')});
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2400);
 await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();
 // real conditions: entries resolved into seed rows, and the control enabled
 await p.locator('.draw-seed-row').first().waitFor({timeout:15000});
 const gen=p.locator('.tour-ws-draw button',{hasText:/Generate draw/i}).first();
 await gen.waitFor({state:'visible',timeout:15000});
 for(let i=0;i<40;i++){if(await gen.isEnabled())break;await p.waitForTimeout(250)}
 p.once('dialog',d=>d.accept());
 let postStatus=null,postBody=null;
 p.on('response',async r=>{if(r.url().includes('/draw')&&r.request().method()==='POST'){postStatus=r.status();try{postBody=(await r.text()).slice(0,200)}catch{}}});
 await gen.click();
 // assert the database has rows before anything else
 let rows=0;
 for(let i=0;i<40;i++){rows=await p.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`);if(!r.ok)return 0;const j=await r.json();return (j.matches||[]).length},t.id);if(rows>0)break;await p.waitForTimeout(250)}
 if(!rows){const err=await p.evaluate(()=>document.querySelector('.live-error')?.innerText||null);
  console.log('POST',postStatus,JSON.stringify(postBody),'PAGE ERROR',JSON.stringify(err));
  throw new Error('draw generated no matches for '+t.name)}
 console.log('DRAW ROWS',rows);
 await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Participants/}).first().click();await p.waitForTimeout(1800);
 const out=await p.evaluate(()=>{
  const clipped=[],ell=[],scrollers=[];
  for(const el of document.querySelectorAll('body *')){
   const st=getComputedStyle(el);
   if((st.overflowX==='auto'||st.overflowX==='scroll')&&el.scrollWidth>el.clientWidth+1)
    scrollers.push({cls:(el.className||'').toString().slice(0,40),sw:el.scrollWidth,cw:el.clientWidth});
   if(el.children.length)continue;
   if(st.display==='none'||st.visibility==='hidden')continue;
   const txt=(el.textContent||'').trim();if(!txt)continue;
   if(el.scrollWidth>el.clientWidth+1&&el.clientWidth>0)clipped.push({t:txt.slice(0,24),sw:el.scrollWidth,cw:el.clientWidth});
   if(/…$/.test(txt))ell.push(txt.slice(0,24));
  }
  const table=document.querySelector('.tour-page-table');
  const tRect=table?table.getBoundingClientRect():null;
  const cells=[...document.querySelectorAll('.tour-page-table tbody tr:first-child th, .tour-page-table tbody tr:first-child td')].map(c=>({text:c.innerText.replace(/\s+/g,' ').slice(0,20),right:Math.round(c.getBoundingClientRect().right)}));
  return {clipped:clipped.length,ell:ell.length,scrollers,cells,tableRight:tRect?Math.round(tRect.right):null,vw:innerWidth};
 });
 console.log('PARTICIPANTS 390',JSON.stringify(out));
 await p.screenshot({path:process.argv[2]||'artifacts/ws/part-390.png'});
}finally{try{v.kill()}catch{};try{server.kill()}catch{};try{await b.close()}catch{}}
