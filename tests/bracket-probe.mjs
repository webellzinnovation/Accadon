import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const mk=async role=>{const c=await b.newContext({viewport:{width:390,height:844}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
  await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(2000);return p};
 const admin=await mk('academy_admin');
 const t=await admin.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();return (j.tournaments||[]).find(x=>x.name==='Winter Knockout')});
 const gen=await admin.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});return r.status},t.id);
 const rows=await admin.evaluate(async id=>{const r=await fetch(`/api/live/tournaments/${id}/draw`);if(!r.ok)return 0;return ((await r.json()).matches||[]).length},t.id);
 console.log('GEN',gen,'ROWS',rows);
 const p=await mk('player');
 await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+t.id);await p.waitForTimeout(2400);
 await p.locator('.tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click();await p.waitForTimeout(2000);
 const out=await p.evaluate(()=>{
  const panel=document.querySelector('.tour-ws-draw');
  if(!panel)return {no:true};
  const pr=panel.getBoundingClientRect();
  const card=document.querySelector('.tour-page-card').getBoundingClientRect();
  const over=[];
  for(const el of panel.querySelectorAll('*')){
   const r=el.getBoundingClientRect();
   if(r.width>0&&(r.right>card.right+1||el.scrollWidth>el.clientWidth+1))
    over.push({cls:(el.className||'').toString().slice(0,34),tag:el.tagName,right:Math.round(r.right),w:Math.round(r.width),sw:el.scrollWidth,cw:el.clientWidth});
  }
  const finals=[...panel.querySelectorAll('*')].filter(n=>n.children.length===0&&/FINALS|^F\d/i.test((n.textContent||'').trim()))
   .map(n=>({text:(n.textContent||'').trim().slice(0,14),cls:(n.className||'').toString().slice(0,30),r:Math.round(n.getBoundingClientRect().right),t:Math.round(n.getBoundingClientRect().top)}));
  const lines=[...panel.querySelectorAll('svg,svg *, [class*=line],[class*=connector],[class*=rail]')].slice(0,6).map(n=>({cls:(n.getAttribute('class')||n.tagName).slice(0,30),r:Math.round(n.getBoundingClientRect().right),w:Math.round(n.getBoundingClientRect().width)}));
  return {panelRight:Math.round(pr.right),cardRight:Math.round(card.right),vw:innerWidth,over:over.slice(0,12),finals,lines};
 });
 console.log('PROBE',JSON.stringify(out));
 await p.locator('.tour-ws-draw').first().scrollIntoViewIfNeeded();await p.waitForTimeout(400);
 await p.screenshot({path:'artifacts/ws/probe-bracket-390.png'});
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,180))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
