/* Generate the draw on the fixture event as its organiser, then run the two
   checks over the bracket, the fixture list and a fixture's score panel. */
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
   return {clipped,ell,seps,fixtures:document.querySelectorAll('.tour-ws-fixture').length};
  });
  totals.clipped+=out.clipped.length;totals.ellipsis+=out.ell.length;totals.separators+=out.seps.length;totals.pages++;
  console.log(label,'clipped',out.clipped.length,JSON.stringify(out.clipped.slice(0,3)),'ellipsis',out.ell.length,JSON.stringify(out.ell.slice(0,3)),'separators',out.seps.length,JSON.stringify(out.seps.slice(0,3)),'fixtures',out.fixtures);
  return out;
 };
 for(const width of [390,768]){
  const c=await b.newContext({viewport:{width,height:width<500?844:1024}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
  await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2200);
  const ids=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).map(t=>({id:t.id,status:t.status,name:t.name}))});
  let done=false;
  for(const t of ids){
   await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2400);
   const tab=p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first();
   if(!(await tab.count()))continue;
   await tab.click();await p.waitForTimeout(1600);
   p.once('dialog',d=>d.accept());
   const gen=p.locator('button',{hasText:/Regenerate from accepted entries/i}).first();
   if(await gen.count()){try{await gen.click({timeout:4000});await p.waitForTimeout(2600)}catch{console.log(width,t.name,'generate refused')}}
   const out=await scan(p,width+' draw/'+t.name);
   if(out.fixtures>0){
    const row=p.locator('.tour-ws-fixture-main').first();
    await row.click({timeout:5000});await p.waitForTimeout(1400);
    await scan(p,width+' draw/'+t.name+' fixture score panel');
    await p.screenshot({path:`artifacts/ws/draw-${width}.png`,fullPage:false});
    done=true;break;
   }
  }
  if(!done)console.log(width,'no event produced fixtures');
  await c.close();
 }
 console.log('TOTALS',JSON.stringify(totals));
}finally{try{v.kill()}catch{};try{server.kill()}catch{};try{await b.close()}catch{}}
