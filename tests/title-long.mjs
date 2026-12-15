import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import fs from 'node:fs';import crypto from 'node:crypto';
const md5=p=>crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex');
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('fixture timeout')),100000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
const probe=`(()=>{const h=document.querySelector('.tour-page-hero h1')||document.querySelector('.pub-t h1');
 if(!h)return null;const r=h.getBoundingClientRect();const lh=parseFloat(getComputedStyle(h).lineHeight)||1;
 const st=getComputedStyle(h);
 /* per-word boxes: if a word is wider than the line box, it had to break mid-word */
 const words=h.textContent.trim().split(/\\s+/);const ww=[];
 const range=document.createRange();
 const walk=(node)=>{if(node.nodeType===3){const t=node.textContent;let i=0;
   for(const w of words){const k=t.indexOf(w,i);if(k<0)continue;range.setStart(node,k);range.setEnd(node,k+w.length);
    const b=range.getBoundingClientRect();ww.push({w,width:Math.round(b.width),left:Math.round(b.left)});i=k+w.length}}};
 const tw=document.createTreeWalker(h,NodeFilter.SHOW_TEXT);let n;while(n=tw.nextNode())walk(n);
 const box=Math.round(h.clientWidth);
 const below=document.querySelector('.tour-page-hero')?.nextElementSibling;
 const heroEl=document.querySelector('.tour-page-hero');
 return {text:h.textContent.trim(),fs:st.fontSize,lines:Math.round(r.height/lh),box,
  wrap:{overflowWrap:st.overflowWrap,wordBreak:st.wordBreak,hyphens:st.hyphens},
  words:ww,anyWordWider:ww.filter(x=>x.width>box+1).map(x=>x.w),
  hScroll:h.scrollWidth>h.clientWidth+1,
  heroBottom:heroEl?Math.round(heroEl.getBoundingClientRect().bottom):null,
  nextTop:below?Math.round(below.getBoundingClientRect().top):null,
  nextTag:below?below.className.toString().slice(0,24):null,
  pageOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth+1}})()`;
async function main(){
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const c=await b.newContext({viewport:{width:390,height:900}});const p=await c.newPage();
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:'academy_admin'})}));
 await p.goto('http://127.0.0.1:5173/app');await p.waitForTimeout(1500);
 const evs=await p.evaluate(async()=>{const r=await fetch('/api/live/tournaments');const j=await r.json();
  for(const t of (j.tournaments||[]))await fetch(`/api/live/tournaments/${t.id}/draw`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  return (j.tournaments||[]).map(t=>({id:t.id,name:t.name}))});
 const shots={};
 for(const ev of evs.filter(e=>/Knockout|Round Robin/.test(e.name))){
  for(const w of [390,320]){
   await p.setViewportSize({width:w,height:900});
   await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+ev.id);await p.waitForTimeout(1800);
   const m=await p.evaluate(probe);
   console.log('WS',ev.name.replace(/ /g,'_')+'_'+w,JSON.stringify(m).slice(0,420));
   if(w===390||w===320){await p.locator('.tour-page-hero').first().screenshot({path:`/downloads/t34-${ev.name.split(' ')[1]}-${w}.png`}).catch(()=>{})}
  }}
 const anon=await b.newContext({viewport:{width:390,height:900}});const q=await anon.newPage();
 for(const ev of evs.filter(e=>/Knockout|Round Robin/.test(e.name))){
  for(const w of [390,320]){
   await q.setViewportSize({width:w,height:900});
   await q.goto('http://127.0.0.1:5173/t/'+ev.id);await q.waitForTimeout(2000);
   const m=await q.evaluate(probe);
   console.log('PUB',ev.name.replace(/ /g,'_')+'_'+w,JSON.stringify(m).slice(0,420));
  }}
 const files=fs.readdirSync('/downloads').filter(f=>f.startsWith('t34-'));
 console.log('MD5',JSON.stringify(Object.fromEntries(files.map(f=>[f,md5('/downloads/'+f)]))));
}
try{await main()}catch(e){console.error('FAILED',String(e).slice(0,200))}finally{try{v&&v.kill()}catch{};try{server.kill()}catch{};try{b&&await b.close()}catch{}}
