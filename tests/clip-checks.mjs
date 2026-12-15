/* Two checks the range check cannot see: deliberate clipping (an ellipsis, or a
   box whose content is wider than it) and stray separators left by empty fields. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;const totals={clipped:0,ellipsis:0,separators:0};
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const signIn=async(role)=>{const c=await b.newContext();const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  if(role)await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
  return p};
 const scan=async(p,label)=>{
  const out=await p.evaluate(()=>{
   const clipped=[],ell=[],seps=[];
   for(const el of document.querySelectorAll('body *')){
    if(el.children.length)continue;
    const st=getComputedStyle(el);if(st.display==='none'||st.visibility==='hidden')continue;
    const t=(el.textContent||'').trim();if(!t)continue;
    if(el.scrollWidth>el.clientWidth+1&&el.clientWidth>0)clipped.push({t:t.slice(0,34),sw:el.scrollWidth,cw:el.clientWidth});
    if(/…$/.test(t))ell.push(t.slice(0,34));
    if(/·\s*·/.test(t)||/·\s*[—–-]\s*·/.test(t))seps.push(t.slice(0,44));
   }
   return {clipped,ell,seps};
  });
  totals.clipped+=out.clipped.length;totals.ellipsis+=out.ell.length;totals.separators+=out.seps.length;
  console.log(label,'clipped',out.clipped.length,JSON.stringify(out.clipped.slice(0,3)),'ellipsis',out.ell.length,JSON.stringify(out.ell.slice(0,3)),'separators',out.seps.length,JSON.stringify(out.seps.slice(0,3)));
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
  const p=await signIn('academy_admin');await p.setViewportSize({width,height:width<500?844:1024});
  for(const page of ['signin-as','academy/dashboard','academy/players','academy/subscriptions','academy/assessments','academy/account']){
   await p.goto('http://127.0.0.1:5173/'+page);await p.waitForTimeout(1600);
   await scan(p,width+' '+page);
  }
  if(width===390){
   console.log('bg-rules',JSON.stringify(await p.evaluate(()=>{const hits=[];const walk=(rules,name)=>{for(const r of rules){if(r.cssRules&&!r.selectorText){walk(r.cssRules,name);continue}if(!r.selectorText)continue;let m=false;try{m=document.documentElement.matches(r.selectorText)}catch{}if(!m)continue;const bg=r.style?.getPropertyValue('background')||r.style?.getPropertyValue('background-color');if(bg)hits.push({sel:r.selectorText.slice(0,60),bg:bg.slice(0,60)})}};for(const sh of document.styleSheets){let rules;try{rules=sh.cssRules}catch{continue}walk(rules,(sh.href||'inline').split('/').pop())}return hits})));
  }
  await p.close();
  for(const role of ['player','parent','family']){
   const q=await signIn(role);await q.setViewportSize({width,height:width<500?844:1024});
   await q.goto('http://127.0.0.1:5173/app');await q.waitForTimeout(2000);
   await scan(q,width+' app/'+role);
   await q.close();
  }
 }
 // the tournament pages: an event open, its entry list, its draw panel, a match score panel
 for(const width of [390,768]){
  for(const role of ['player','parent','family','academy_admin']){
   const p=await signIn(role);await p.setViewportSize({width,height:width<500?844:1024});
   await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2200);
   const ids=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).map(t=>({id:t.id,name:t.name,status:t.status}))});
   if(!ids.length){console.log(width,'tournament/'+role,'no tournaments visible');await p.close();continue}
   const t=ids.find(x=>x.status==='published')||ids[0];
   await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2600);
   await scan(p,width+' tour/'+role+' event open');
   const heads=await p.locator('h2,h3').evaluateAll(ns=>ns.map(n=>(n.textContent||'').trim()).filter(Boolean).slice(0,10));
   console.log(width,'tour/'+role,'sections',JSON.stringify(heads));
   const match=p.locator('button, [role=button], tr').filter({hasText:/table\s*\d|match|score/i}).first();
   if(await match.count()){try{await match.click({timeout:4000});await p.waitForTimeout(1800);await scan(p,width+' tour/'+role+' match panel')}catch{console.log(width,'tour/'+role,'match panel not openable')}}
   else console.log(width,'tour/'+role,'no match control on page');
   await p.goto('http://127.0.0.1:5173/app#/t/'+t.id);await p.waitForTimeout(2400);
   await scan(p,width+' tour/'+role+' public event');
   await p.close();
  }
 }
 console.log('TOTALS',JSON.stringify(totals));
}finally{await b?.close();v?.kill();server.kill()}
