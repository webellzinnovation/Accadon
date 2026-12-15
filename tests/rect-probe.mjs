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
 const ctx=await b.newContext();
 const p=await ctx.newPage();await p.setViewportSize({width:1280,height:900});
 await p.goto('http://127.0.0.1:5173/signin-as');await p.locator('.signin-as-group').first().waitFor();
 await p.evaluate(()=>fetch('/api/live/test/signin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'draws-admin@example.test'})}));
 await p.goto('http://127.0.0.1:5173/academy/players');await p.waitForTimeout(2200);
 const out=await p.evaluate(()=>{
  const r=e=>{const b=e.getBoundingClientRect();const c=getComputedStyle(e);return {x:Math.round(b.x),right:Math.round(b.right),w:Math.round(b.width),h:Math.round(b.height),pad:c.padding,mr:c.marginRight,radius:c.borderRadius,bg:c.backgroundColor,border:c.borderTopWidth+' '+c.borderTopColor,bs:c.boxSizing}};
  const res={};
  res.panel=r(document.querySelector('.ap-panel'));
  res.search=r(document.querySelector('.ap-search'));
  res.input=r(document.querySelector('.ap-search input'));
  const chip=document.querySelector('.ap-days button[aria-pressed=true]');if(chip)res.chipPressed=r(chip);
  const chip2=document.querySelector('.ap-days button[aria-pressed=false]');if(chip2)res.chipIdle=r(chip2);
  const tg=document.querySelector('.ap-toggle button[aria-pressed=true]');if(tg)res.togglePressed=r(tg);
  const prim=document.querySelector('.ap-actions .button.primary');if(prim)res.primary=r(prim);
  res.sync=r(document.querySelector('.ap-sync'));
  return res;});
 console.log(JSON.stringify(out,null,1));
 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(700);
 const out2=await p.evaluate(()=>{const r=e=>{const b=e.getBoundingClientRect();const c=getComputedStyle(e);return {x:Math.round(b.x),right:Math.round(b.right),w:Math.round(b.width),h:Math.round(b.height),radius:c.borderRadius}};
  return {panel:r(document.querySelector('.ap-panel')),search:r(document.querySelector('.ap-search')),chip:r(document.querySelector('.ap-days button')),primary:r(document.querySelector('.ap-actions .button.primary'))}});
 console.log('390',JSON.stringify(out2));
}finally{await b?.close();v?.kill();server.kill()}
