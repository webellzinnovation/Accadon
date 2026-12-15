/* The sweep, rebuilt on the proven sequence: sign in, POST the draw, open the
   event, click Schedule, wait for the cards, then measure. Every scan asserts
   the cards are there, so an empty schedule can never report as clean. */
import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;const totals={scans:0,clipped:0,ellipsis:0,separators:0,overflowing:0};
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const mk=async(role,width=390)=>{const c=await b.newContext({viewport:{width,height:width<500?844:1024}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
  await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2000);return p};
 const admin=await mk('academy_admin');
 const events=await admin.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();
  return (j.tournaments||[]).filter(t=>['Winter Round Robin','Winter Knockout'].includes(t.name)).map(t=>({id:t.id,name:t.name}))});
 for(const ev of events){
  const gen=await admin.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});return r.status},ev.id);
  const rows=await admin.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`);if(!r.ok)return 0;return ((await r.json()).matches||[]).length},ev.id);
  console.log('SETUP',ev.name,'post',gen,'rows',rows);
  if(!rows)throw new Error('no draw rows for '+ev.name)}
 const scan=async(p,label,requireCards)=>{
  const out=await p.evaluate(()=>{
   const clipped=[],ell=[],seps=[];const card=document.querySelector('.tour-page-card');
   const cardRight=card?card.getBoundingClientRect().right:innerWidth;
   let overflowing=0;
   for(const el of document.querySelectorAll('.tour-ws-draw *, .tour-page-card *')){
    const r=el.getBoundingClientRect();
    if(r.width>0&&r.right>cardRight+1)overflowing++;
   }
   for(const el of document.querySelectorAll('body *')){
    if(el.children.length)continue;const st=getComputedStyle(el);
    if(st.display==='none'||st.visibility==='hidden')continue;
    const t=(el.textContent||'').trim();if(!t)continue;
    if(el.scrollWidth>el.clientWidth+1&&el.clientWidth>0)clipped.push(t.slice(0,26));
    if(/…$/.test(t))ell.push(t.slice(0,26));
    if(/·\s*·/.test(t)||/·\s*[—–-]\s*·/.test(t))seps.push(t.slice(0,30));
   }
   const cards=document.querySelectorAll('.tour-ws-fixture, .wttx-match, .draw-match, .draw-bye').length;
   return {clipped:clipped.length,ell:ell.length,seps:seps.length,overflowing,cards,
    rounds:[...document.querySelectorAll('.draw-round')].map(r=>({head:(r.querySelector('h3')?.textContent||'').trim(),cards:r.querySelectorAll('.draw-match,.draw-bye,.wttx-match').length})).slice(0,6),
    inputsInPanel:document.querySelectorAll('.tour-ws-draw input').length}});
  totals.scans++;totals.clipped+=out.clipped;totals.ellipsis+=out.ell;totals.separators+=out.seps;totals.overflowing+=out.overflowing;
  if(requireCards&&!out.cards)throw new Error('EMPTY SCHEDULE at '+label);
  console.log(label,'cards',out.cards,'clipped',out.clipped,'ellipsis',out.ell,'separators',out.seps,'past-card',out.overflowing,'inputs',out.inputsInPanel,'rounds',JSON.stringify(out.rounds));
  return out};
 for(const width of [390,768]){
  for(const role of ['academy_admin','player','parent']){
   for(const ev of events){
    const p=await mk(role,width);
    await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+ev.id);await p.waitForTimeout(2400);
    const tabs=p.locator('.tour-ws-tabs [role=tab]');
    for(const name of ['Schedule']){
     const tab=tabs.filter({hasText:new RegExp('^'+name)}).first();
     if(!(await tab.count())){console.log(width,role,ev.name,name,'tab missing');continue}
     await tab.click();await p.waitForTimeout(1200);
     if(name==='Schedule')await p.locator('.tour-ws-fixture, .wttx-match, .draw-match, .draw-bye').first().waitFor({timeout:9000});
     await p.waitForTimeout(400);
     const out=await scan(p,`${width} ${role} ${ev.name} ${name}`,name==='Schedule');
     if(name==='Schedule'&&width===390&&role==='player'&&ev.name==='Winter Knockout'){
      await p.locator('.tour-ws-draw').first().scrollIntoViewIfNeeded();await p.waitForTimeout(300);
      await p.screenshot({path:'artifacts/ws/sweep-player-knockout-390.png'})}
    }
    await p.context().close();
   }
  }
 }
 console.log('TOTALS',JSON.stringify(totals));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,240))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
