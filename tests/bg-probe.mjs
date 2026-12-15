import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();const p=await ctx.newPage();await p.setViewportSize({width:1280,height:900});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(2000);
 const out=await p.evaluate(()=>{
  const all=[];for(const ss of document.styleSheets){let rs;try{rs=ss.cssRules}catch{continue}for(const r of rs){if(r.style)all.push(r)}}
  const probe=(el,label)=>{if(!el)return {label,missing:true};const cs=getComputedStyle(el);
   const hits=all.filter(r=>{try{return el.matches(r.selectorText)}catch{return false}})
     .filter(r=>r.style.background||r.style.backgroundImage||r.style.backgroundColor)
     .map(r=>({sel:r.selectorText.slice(0,90),bg:(r.style.background||'').slice(0,70),bi:(r.style.backgroundImage||'').slice(0,60),imp:r.style.getPropertyPriority('background')||r.style.getPropertyPriority('background-image')||r.style.getPropertyPriority('background-color')}));
   return {label,cls:String(el.className||''),tag:el.tagName,bgi:cs.backgroundImage.slice(0,60),bgc:cs.backgroundColor,hits};};
  const chip=[...document.querySelectorAll('*')].find(e=>e.children.length===0&&/30 of 30/i.test(e.textContent||''));
  return [probe(document.querySelector('.ap-search'),'search-row'),probe(document.querySelector('.ap-search input'),'search-input'),probe(chip,'shown-chip')];
 });
 console.log(JSON.stringify(out,null,1));
}finally{await b?.close();v?.kill();server.kill()}
