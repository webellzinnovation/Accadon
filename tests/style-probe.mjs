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
  const rules=[];
  for(const ss of document.styleSheets){let rs;try{rs=ss.cssRules}catch{continue}for(const r of rs){if(r.style&&(r.style.backgroundColor||r.style.backgroundImage||r.style.background))rules.push(r)}}
  const rows=[];
  const els=[...document.querySelectorAll('input,select,textarea,button,[class*=kit-select],[class*=kit-date],[class*=chip],[class*=ap-day],[class*=ap-tile]')];
  for(const el of els){
   const cs=getComputedStyle(el);
   const bg=cs.backgroundColor, bi=cs.backgroundImage;
   const tint=bg!=='rgba(0, 0, 0, 0)'&&!/^rgb\(255, 255, 255\)/.test(bg);
   if(!tint&&!/gradient/.test(bi))continue;
   const win=rules.filter(r=>{try{return el.matches(r.selectorText)}catch{return false}}).map(r=>r.selectorText.slice(0,70)+' :: '+(r.style.backgroundColor||r.style.backgroundImage||r.style.background).slice(0,60)).slice(-3);
   rows.push({tag:el.tagName.toLowerCase(),cls:String(el.className||'').slice(0,50),bg,bi:bi.slice(0,50),win});
  }
  const days=document.querySelector('.ap-days');
  return {rows,days:days?days.outerHTML.replace(/\s+/g,' ').slice(0,700):null,
   tiles:[...document.querySelectorAll('.ap-tile')].map(t=>({cls:String(t.className),bg:getComputedStyle(t).backgroundColor})).filter(t=>t.cls!=='ap-tile'),
   dayPressed:(()=>{const b=document.querySelector('.ap-days button[aria-pressed="true"]');if(!b)return null;const c=getComputedStyle(b);return {text:b.textContent,color:c.color,bg:c.backgroundColor,op:c.opacity,w:Math.round(b.getBoundingClientRect().width)}})()};
 });
 console.log(JSON.stringify(out,null,1));
}finally{await b?.close();v?.kill();server.kill()}
