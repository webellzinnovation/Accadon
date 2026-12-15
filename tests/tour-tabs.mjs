/* Clip/ellipsis/separator sweep inside the tournament event page tabs:
   entry list (Participants), draw + fixtures (Schedule), a fixture row's score
   panel, Standings, All Results, Statistics. Plus the three workspace headlines. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;const totals={clipped:0,ellipsis:0,separators:0,pages:0};
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const signIn=async(role,width)=>{const c=await b.newContext({viewport:{width,height:width<500?844:1024}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
  return p};
 const scan=async(p,label)=>{
  const out=await p.evaluate(()=>{const clipped=[],ell=[],seps=[];
   for(const el of document.querySelectorAll('body *')){
    if(el.children.length)continue;const st=getComputedStyle(el);
    if(st.display==='none'||st.visibility==='hidden')continue;
    const t=(el.textContent||'').trim();if(!t)continue;
    if(el.scrollWidth>el.clientWidth+1&&el.clientWidth>0)clipped.push({t:t.slice(0,34),sw:el.scrollWidth,cw:el.clientWidth});
    if(/…$/.test(t))ell.push(t.slice(0,34));
    if(/·\s*·/.test(t)||/·\s*[—–-]\s*·/.test(t))seps.push(t.slice(0,44));
   }
   const h1=document.querySelector('h1');const head=h1?h1.innerText.replace(/\s+/g,' ').trim():'';
   return {clipped,ell,seps,head};
  });
  totals.clipped+=out.clipped.length;totals.ellipsis+=out.ell.length;totals.separators+=out.seps.length;totals.pages++;
  console.log(label,'clipped',out.clipped.length,JSON.stringify(out.clipped.slice(0,3)),'ellipsis',out.ell.length,JSON.stringify(out.ell.slice(0,3)),'separators',out.seps.length,JSON.stringify(out.seps.slice(0,3)),'h1',JSON.stringify(out.head.slice(0,60)));
 };
 {const g=await signIn('academy_admin',768);
  await g.goto('http://127.0.0.1:5173/app');await g.waitForTimeout(2200);
  const t=await g.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Round Robin')});
  const rows=await g.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
   if(!r.ok)return {status:r.status,body:(await r.text()).slice(0,120)};
   const d=await fetch(`/api/live/tournaments/${id}/draw`);const j=await d.json();return {status:200,matches:(j.matches||[]).length}},t.id);
  if(!rows.matches)throw new Error('setup draw failed '+JSON.stringify(rows));
  console.log('SETUP draw rows',rows.matches);
  await g.context().close()}
 for(const width of [390,768]){
  for(const role of ['academy_admin','player','family']){
   const p=await signIn(role,width);
   await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2200);
   await p.screenshot({path:`artifacts/ws/head-${role}-${width}.png`,clip:{x:0,y:0,width,height:Math.min(360,width<500?360:360)}});
   const ids=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).map(t=>({id:t.id,status:t.status}))});
   const t=ids.find(x=>x.status==='published')||ids[0];
   if(!t){console.log(width,role,'no event');await p.context().close();continue}
   await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2600);
   await scan(p,width+' '+role+' event home');
   for(const name of ['Participants','Schedule','Standings','All Results','Statistics']){
    const tab=p.locator('.tour-ws-tabs [role=tab]').filter({hasText:new RegExp('^'+name)}).first();
    if(!(await tab.count())){console.log(width,role,name,'tab missing');continue}
    await tab.click();
    if(name==='Schedule'){
     // wait for the draw itself, not a fixed delay
     await p.locator('.tour-ws-fixture, .draw-match, .draw-bye, .wttx-match').first().waitFor({timeout:9000}).catch(()=>{});
    }else await p.waitForTimeout(1600);
    await p.waitForTimeout(600);
    await scan(p,width+' '+role+' '+name);
    if(name==='Schedule'){
     const row=p.locator('.tour-ws-fixture-main, .wttx-match, .draw-match').first();
     if(await row.count()){try{await row.click({timeout:3000});await p.waitForTimeout(1200);await scan(p,width+' '+role+' fixture score panel')}catch{console.log(width,role,'fixture row not clickable')}}
     else console.log(width,role,'no match cards on the schedule');
    }
   }
   await p.context().close();
  }
 }
 console.log('TOTALS',JSON.stringify(totals));
}finally{try{v.kill()}catch{};try{server.kill()}catch{};try{await b.close()}catch{}}
