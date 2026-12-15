import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
const widths=process.argv.slice(2).map(Number);
const server=spawn('node',['--import','tsx','tests/live-fixture-server.ts'],{stdio:['ignore','pipe','inherit'],env:{...process.env,FIXTURE_DRAWS:'1',ACCADON_TEST_SIGNIN:'1'}});
const waitReady=s=>new Promise((res,rej)=>{const t=setTimeout(()=>rej(new Error('timeout')),60000);s.stdout.on('data',d=>{if(String(d).includes('READY')){clearTimeout(t);res()}})});
let b,v;
try{
 b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
 v=spawn('node',['node_modules/vite/bin/vite.js','--host','127.0.0.1'],{stdio:'ignore'});
 await waitReady(server);
 for(let i=0;i<80;i++){try{await fetch('http://127.0.0.1:5173/');break}catch{await new Promise(r=>setTimeout(r,200))}}
 const ctx=await b.newContext();
 for(const width of widths){
  const p=await ctx.newPage();await p.setViewportSize({width,height:900});
  await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
  await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
  await p.goto('http://127.0.0.1:5173/academy/dashboard');await p.waitForTimeout(2200);
  const out=await p.evaluate(()=>{
   const R=(sel)=>{const e=document.querySelector(sel);if(!e)return null;const r=e.getBoundingClientRect();const cs=getComputedStyle(e);
    return {sel,l:Math.round(r.left),r:Math.round(r.right),t:Math.round(r.top),b:Math.round(r.bottom),pad:cs.paddingLeft+'/'+cs.paddingRight}};
   const gaps=(a,b)=>{const x=document.querySelector(a),y=document.querySelector(b);if(!x||!y)return null;return Math.round(y.getBoundingClientRect().top-x.getBoundingClientRect().bottom)};
   return {items:['.tb-bar','.app-content','.dx','.dx-welcome','.dx-chips','.dx-stats','.dx-grid','.dx-profile','.dx-card'].map(R),
    gaps:{welcome_to_chips:gaps('.dx-welcome','.dx-chips'),chips_to_stats:gaps('.dx-chips','.dx-stats'),stats_to_grid:gaps('.dx-stats','.dx-grid')}};
  });
  console.log('SPACE',width,JSON.stringify(out));
  await p.close();
 }
}finally{await b?.close();v?.kill();server.kill()}
