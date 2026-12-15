/* The tournament page on the roam palette: which colours it actually paints,
   what the fixture holds for entries and categories, and shots per role. */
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
 const open=async(role,width)=>{const c=await b.newContext({viewport:{width,height:width<500?844:1024}});const p=await c.newPage();
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-card').first().waitFor();
  await p.evaluate(r=>fetch('/api/live/test/signin-role',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({role:r})}),role);
  return p};
 // fixture state, read straight from the API the panel calls
 const a=await open('academy_admin',390);
 await a.goto('http://127.0.0.1:5173/app');await a.waitForTimeout(2200);
 const state=await a.evaluate(async()=>{
  const ts=await (await fetch('/api/live/tournaments')).json();
  const t=(ts.tournaments||[]).find(x=>x.name==='Winter Round Robin');
  const cats=await (await fetch(`/api/live/tournaments/${t.id}/categories`)).json();
  const en=await (await fetch('/api/live/entries')).json();
  const mine=(en.entries||[]).filter(e=>e.tournament_id===t.id);
  return {id:t.id,cats:(cats.categories||cats||[]).map(c=>({id:c.id,label:c.label})),entries:mine.map(e=>({status:e.status,category_id:e.category_id,participant:e.participant_name,source:e.entry_source})),allEntries:(en.entries||[]).length};
 });
 console.log('FIXTURE categories',JSON.stringify(state.cats));
 console.log('FIXTURE entries',JSON.stringify(state.entries));
 console.log('FIXTURE all entries visible to admin',state.allEntries);
 for(const role of ['academy_admin','player','family']){
  for(const width of [390,768]){
   const p=await open(role,width);
   await p.goto('http://127.0.0.1:5173/app#/app/tournaments/'+state.id);await p.waitForTimeout(2600);
   await p.locator('.tour-page-tabs [role=tab], .tour-ws-tabs [role=tab]').filter({hasText:/^Schedule/}).first().click({timeout:8000}).catch(()=>{});
   await p.waitForTimeout(1800);
   const audit=await p.evaluate(()=>{
    const hex=c=>{const m=c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);if(!m)return null;
     const [_,r,g,bb,al]=m;if(al!==undefined&&Number(al)<0.99)return 'rgba('+r+','+g+','+bb+','+al+')';
     return '#'+[r,g,bb].map(n=>Number(n).toString(16).padStart(2,'0')).join('').toUpperCase()};
    const allowed=new Set(['#4169F5','#D7FF35','#111111','#FFFFFF','#F7F5F0','#9998A6','#EA87ED','#8EE5F0','#B6F5B9','#F9E99C','#000000','#1B1B1B']);
    const hits={};
    for(const el of document.querySelectorAll('.tour-page *, .tour-ws-tabs *')){
     const st=getComputedStyle(el);
     for(const prop of ['color','backgroundColor','borderTopColor','borderBottomColor','outlineColor']){
      const raw=st[prop];if(!raw)continue;
      const h=hex(raw);if(!h)continue;
      if(h.startsWith('rgba('))continue;
      if(allowed.has(h))continue;
      const k=h+' on '+(el.className&&typeof el.className==='string'?el.className.split(' ')[0]:el.tagName)+' '+prop;
      hits[k]=(hits[k]||0)+1;
     }
    }
    return hits;
   });
   const fixtures=await p.evaluate(()=>document.querySelectorAll('.tour-ws-fixture').length);
   const panel=await p.evaluate(()=>{const d=document.querySelector('.tour-ws-draw');if(!d)return null;
    return {text:d.innerText.replace(/\s+/g,' ').slice(0,220),buttons:[...d.querySelectorAll('button')].map(b=>b.textContent.trim()).slice(0,8)}});
   if(role==='academy_admin'&&width===390)console.log('PANEL',JSON.stringify(panel));
   console.log('AUDIT',width,role,'offpalette',JSON.stringify(audit),'fixtures',fixtures);
   await p.screenshot({path:`artifacts/ws/tour-${role}-${width}.png`,fullPage:false});
   await p.context().close();
  }
 }
}finally{try{v.kill()}catch{};try{server.kill()}catch{};try{await b.close()}catch{}}
