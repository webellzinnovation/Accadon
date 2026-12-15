import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',FIXTURE_PAYMENTS:'1',ACCADON_TEST_SIGNIN:'1'}});
const ready=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await ready(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();
 for(const width of [1280,390]){
  const p=await ctx.newPage();await p.setViewportSize({width,height:width<500?844:900});
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/academy/dashboard');await p.waitForTimeout(2000);
  const m=await p.evaluate(()=>{
   const box=(sel)=>{const el=document.querySelector(sel);if(!el)return null;const r=el.getBoundingClientRect();const c=getComputedStyle(el);return {h:Math.round(r.height),w:Math.round(r.width),pad:c.padding,mt:c.marginTop,mb:c.marginBottom,gap:c.rowGap||c.gap}};
   const split=document.querySelector('.dx-split');
   const splitInfo=split?{rect:split.getBoundingClientRect().toJSON(),kids:[...split.children].map(c=>({tag:c.tagName,h:Math.round(c.getBoundingClientRect().height),w:Math.round(c.getBoundingClientRect().width),style:c.getAttribute('style'),bg:getComputedStyle(c).backgroundColor}))}:null;
   return {split:splitInfo,welcome:box('.dx-welcome'),chips:box('.dx-chips'),chip:box('.dx-chip'),stats:box('.dx-stats article'),statIcon:box('.dx-stat-icon'),card:box('.dx-card'),profilePhoto:box('.dx-profile-photo'),grid:box('.dx-grid'),meter:box('.dx-meter'),pageGap:box('.dx')};
  });
  console.log(width,JSON.stringify(m,null,0));
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
