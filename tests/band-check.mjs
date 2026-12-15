import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1600);
 const t=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 await p.evaluate(async id=>{await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})},t.id);
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2200);
 const labels=await p.locator('.tour-ws-tabs [role=tab]').allInnerTexts();
 for(const lab of labels){const key=lab.trim().split(/[^A-Za-z]/)[0];
  await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:new RegExp('^'+key)}).first().click();await p.waitForTimeout(1200);
  const n=await p.locator('.draw-match-actions').count();
  if(n>0){console.log('ACTIONS ON TAB '+key+' count '+n);break}}
 await p.waitForTimeout(400);
 const measure=async()=>p.evaluate(()=>{
  const band=document.querySelector('.tb-band'),bar=document.querySelector('.tb-bar');
  const br=bar.getBoundingClientRect(),bd=band.getBoundingClientRect();
  const leaks=[];
  for(const el of document.querySelectorAll('body *')){
   if(el===band||band.contains(el)||el.contains(band))continue;
   const r=el.getBoundingClientRect();if(r.width<2||r.height<2)continue;
   if(r.bottom<=0||r.top>=bd.bottom)continue;
   const st=getComputedStyle(el);const bg=st.backgroundColor;
   const opaque=bg&&bg!=='rgba(0, 0, 0, 0)';
   if(opaque||st.color!=='rgb(17, 17, 17)')leaks.push({tag:el.tagName,cls:(el.className||'').toString().split(' ')[0],top:Math.round(r.top),bottom:Math.round(r.bottom),bg})}
  const card=[...document.querySelectorAll('.draw-match,.wttx-match')].find(m=>m.querySelector('.draw-match-actions'))||[...document.querySelectorAll('.draw-match-actions')].map(a=>a.parentElement).find(Boolean);
  const act=card.querySelector('.draw-match-actions'),foot=card.querySelector('.draw-match-foot')||card.querySelector('.wttx-sched');
  const btn=act.querySelector('button');
  return {band:{top:Math.round(bd.top),bottom:Math.round(bd.bottom),h:Math.round(bd.height)},
   bar:{top:Math.round(br.top),bottom:Math.round(br.bottom),h:Math.round(br.height)},
   leaksInBand:leaks.length,leakSample:leaks.slice(0,5),
   card:{top:Math.round(card.getBoundingClientRect().top),bottom:Math.round(card.getBoundingClientRect().bottom)},
   actions:{top:Math.round(act.getBoundingClientRect().top),bottom:Math.round(act.getBoundingClientRect().bottom)},
   foot:{top:Math.round(foot.getBoundingClientRect().top),bottom:Math.round(foot.getBoundingClientRect().bottom)},
   btn:{h:Math.round(btn.getBoundingClientRect().height),w:Math.round(btn.getBoundingClientRect().width),font:getComputedStyle(btn).fontSize,radius:getComputedStyle(btn).borderRadius,order:act.compareDocumentPosition(foot)&Node.DOCUMENT_POSITION_FOLLOWING?'actions-before-foot':'foot-before-actions'},
   actionsInsideCard:act.getBoundingClientRect().bottom<=card.getBoundingClientRect().bottom+1};
 });
 console.log('UNSCROLLED',JSON.stringify(await measure()));
 await p.evaluate(()=>window.scrollTo(0,700));await p.waitForTimeout(600);
 console.log('SCROLLED',JSON.stringify(await measure()));
 await p.screenshot({path:'/downloads/band-390.png'});
 const buf=await p.screenshot({clip:{x:0,y:0,width:390,height:20}});
 fs.writeFileSync('/tmp/band-strip.png',buf);
 await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(500);
 await p.screenshot({path:'/downloads/full-390.png',fullPage:true});
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
